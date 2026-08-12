package main

import (
	"archive/zip"
	"bytes"
	"context"
	"crypto/sha256"
	_ "embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"os/exec"
	"runtime"
	"strings"
	"sync"
	"time"
)

const updaterAddress = "127.0.0.1:41731"

//go:embed index.html
var indexHTML []byte

type PackManifest struct {
	Type           string `json:"type"`
	SchemaVersion  int    `json:"schemaVersion"`
	PackageID      string `json:"packageId"`
	PackageVersion string `json:"packageVersion"`
	MinCoreVersion string `json:"minCoreVersion"`
	Collection     struct {
		ID   string `json:"id"`
		Name string `json:"name"`
	} `json:"collection"`
	Tags  []string `json:"tags"`
	Banks []struct {
		ID            string   `json:"id"`
		Title         string   `json:"title"`
		Data          string   `json:"data"`
		SHA256        string   `json:"sha256"`
		QuestionCount int      `json:"questionCount"`
		SourceFile    string   `json:"sourceFile,omitempty"`
		Tags          []string `json:"tags,omitempty"`
	} `json:"banks"`
}

type CanonicalBank struct {
	SchemaVersion string `json:"schemaVersion"`
	Dataset       struct {
		ID string `json:"id"`
	} `json:"dataset"`
	Questions []json.RawMessage `json:"questions"`
}

type parsedResponse struct {
	Manifest PackManifest      `json:"manifest"`
	Banks    []json.RawMessage `json:"banks"`
	BankMeta []map[string]any  `json:"bankMeta"`
}

type clientTracker struct {
	mu         sync.Mutex
	clients    map[string]time.Time
	everSeen   bool
	emptySince time.Time
	startedAt  time.Time
}

func newClientTracker() *clientTracker {
	return &clientTracker{clients: map[string]time.Time{}, startedAt: time.Now()}
}

func (t *clientTracker) touch(id string) bool {
	id = strings.TrimSpace(id)
	if id == "" || len(id) > 160 {
		return false
	}
	t.mu.Lock()
	defer t.mu.Unlock()
	t.clients[id] = time.Now()
	t.everSeen = true
	t.emptySince = time.Time{}
	return true
}

func (t *clientTracker) remove(id string) {
	t.mu.Lock()
	defer t.mu.Unlock()
	delete(t.clients, strings.TrimSpace(id))
	if t.everSeen && len(t.clients) == 0 && t.emptySince.IsZero() {
		t.emptySince = time.Now()
	}
}

func (t *clientTracker) shouldShutdown(now time.Time) bool {
	t.mu.Lock()
	defer t.mu.Unlock()
	for id, last := range t.clients {
		if now.Sub(last) > 8*time.Second {
			delete(t.clients, id)
		}
	}
	if len(t.clients) > 0 {
		t.emptySince = time.Time{}
		return false
	}
	if !t.everSeen {
		return now.Sub(t.startedAt) >= 60*time.Second
	}
	if t.emptySince.IsZero() {
		t.emptySince = now
		return false
	}
	return now.Sub(t.emptySince) >= 2*time.Second
}

func main() {
	tracker := newClientTracker()
	mux := http.NewServeMux()
	server := &http.Server{Addr: updaterAddress, Handler: secureHeaders(mux), ReadHeaderTimeout: 5 * time.Second}
	var shutdownOnce sync.Once
	shutdown := func(delay time.Duration) {
		shutdownOnce.Do(func() {
			go func() {
				time.Sleep(delay)
				ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
				defer cancel()
				_ = server.Shutdown(ctx)
			}()
		})
	}

	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/" {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		_, _ = w.Write(indexHTML)
	})
	mux.HandleFunc("/__alp_health", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]any{"ok": true, "app": "ALP Question Bank Updater", "version": "1.1.0", "origin": "http://" + updaterAddress})
	})
	mux.HandleFunc("/__alp_client/ping", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			w.Header().Set("Allow", "POST")
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		if !tracker.touch(r.URL.Query().Get("id")) {
			writeJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "error": "client id required"})
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"ok": true})
	})
	mux.HandleFunc("/__alp_client/close", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			w.Header().Set("Allow", "POST")
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		tracker.remove(r.URL.Query().Get("id"))
		writeJSON(w, http.StatusOK, map[string]any{"ok": true})
	})
	mux.HandleFunc("/api/parse-pack", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			w.Header().Set("Allow", "POST")
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		if err := r.ParseMultipartForm(96 << 20); err != nil {
			writeJSONError(w, http.StatusBadRequest, "multipart parse failed: "+err.Error())
			return
		}
		file, header, err := r.FormFile("file")
		if err != nil {
			writeJSONError(w, http.StatusBadRequest, "file is required")
			return
		}
		defer file.Close()
		name := strings.ToLower(header.Filename)
		if !strings.HasSuffix(name, ".alppack") && !strings.HasSuffix(name, ".zip") {
			writeJSONError(w, http.StatusBadRequest, "지원 형식은 .alppack 또는 .zip 입니다.")
			return
		}
		data, err := io.ReadAll(io.LimitReader(file, 96<<20))
		if err != nil {
			writeJSONError(w, http.StatusBadRequest, "file read failed")
			return
		}
		parsed, err := parsePack(data)
		if err != nil {
			writeJSONError(w, http.StatusBadRequest, err.Error())
			return
		}
		writeJSON(w, http.StatusOK, parsed)
	})
	mux.HandleFunc("/api/shutdown", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			w.Header().Set("Allow", "POST")
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"ok": true})
		shutdown(120 * time.Millisecond)
	})

	listener, err := net.Listen("tcp", updaterAddress)
	if err != nil {
		log.Fatalf("ALP Updater cannot start on %s: %v. ALP를 완전히 종료한 뒤 다시 실행하세요.", updaterAddress, err)
	}
	url := "http://" + updaterAddress + "/"
	go func() {
		time.Sleep(200 * time.Millisecond)
		_ = openBrowser(url)
	}()
	go func() {
		ticker := time.NewTicker(500 * time.Millisecond)
		defer ticker.Stop()
		for now := range ticker.C {
			if tracker.shouldShutdown(now) {
				shutdown(0)
				return
			}
		}
	}()
	if err := server.Serve(listener); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatal(err)
	}
}

func parsePack(data []byte) (*parsedResponse, error) {
	zr, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		return nil, fmt.Errorf("유효한 ZIP/.alppack이 아닙니다: %w", err)
	}
	files := map[string]*zip.File{}
	for _, file := range zr.File {
		if !file.FileInfo().IsDir() {
			files[filepathClean(file.Name)] = file
		}
	}
	manifestFile := files["alp-pack.json"]
	if manifestFile == nil {
		return nil, errors.New("alp-pack.json manifest가 없습니다")
	}
	rawManifest, err := readZipFile(manifestFile, 2<<20)
	if err != nil {
		return nil, err
	}
	var manifest PackManifest
	if err = json.Unmarshal(rawManifest, &manifest); err != nil {
		return nil, fmt.Errorf("manifest JSON 오류: %w", err)
	}
	if manifest.Type != "alp-question-bank-package" {
		return nil, fmt.Errorf("지원하지 않는 package type: %s", manifest.Type)
	}
	if manifest.SchemaVersion != 1 {
		return nil, fmt.Errorf("지원하지 않는 package schemaVersion: %d", manifest.SchemaVersion)
	}
	if strings.TrimSpace(manifest.PackageID) == "" || strings.TrimSpace(manifest.PackageVersion) == "" {
		return nil, errors.New("packageId/packageVersion이 필요합니다")
	}
	if strings.TrimSpace(manifest.Collection.ID) == "" || strings.TrimSpace(manifest.Collection.Name) == "" {
		return nil, errors.New("collection.id와 collection.name이 필요합니다")
	}
	if len(manifest.Banks) == 0 {
		return nil, errors.New("banks가 비어 있습니다")
	}

	response := &parsedResponse{Manifest: manifest}
	seen := map[string]bool{}
	for _, meta := range manifest.Banks {
		if strings.TrimSpace(meta.ID) == "" || seen[meta.ID] {
			return nil, fmt.Errorf("비어 있거나 중복된 bank id: %s", meta.ID)
		}
		seen[meta.ID] = true
		dataPath := filepathClean(meta.Data)
		if dataPath == "" || strings.HasPrefix(dataPath, "../") {
			return nil, fmt.Errorf("유효하지 않은 bank data 경로: %s", meta.Data)
		}
		file := files[dataPath]
		if file == nil {
			return nil, fmt.Errorf("bank data 파일 누락: %s", meta.Data)
		}
		raw, err := readZipFile(file, 48<<20)
		if err != nil {
			return nil, err
		}
		sum := sha256.Sum256(raw)
		actual := hex.EncodeToString(sum[:])
		expected := strings.TrimPrefix(strings.ToLower(strings.TrimSpace(meta.SHA256)), "sha256:")
		if expected == "" || actual != expected {
			return nil, fmt.Errorf("SHA-256 불일치 또는 누락: %s", meta.ID)
		}
		var bank CanonicalBank
		if err = json.Unmarshal(raw, &bank); err != nil {
			return nil, fmt.Errorf("bank JSON 오류 (%s): %w", meta.ID, err)
		}
		if bank.SchemaVersion != "1.0.0" {
			return nil, fmt.Errorf("지원하지 않는 bank schema (%s): %s", meta.ID, bank.SchemaVersion)
		}
		if bank.Dataset.ID != meta.ID {
			return nil, fmt.Errorf("bank ID 불일치: manifest=%s data=%s", meta.ID, bank.Dataset.ID)
		}
		if len(bank.Questions) == 0 {
			return nil, fmt.Errorf("문항이 없습니다: %s", meta.ID)
		}
		if meta.QuestionCount > 0 && meta.QuestionCount != len(bank.Questions) {
			return nil, fmt.Errorf("문항 수 불일치 (%s): manifest=%d data=%d", meta.ID, meta.QuestionCount, len(bank.Questions))
		}
		response.Banks = append(response.Banks, json.RawMessage(raw))
		response.BankMeta = append(response.BankMeta, map[string]any{"id": meta.ID, "title": meta.Title, "sha256": actual, "questionCount": len(bank.Questions), "sourceFile": meta.SourceFile})
	}
	return response, nil
}

func filepathClean(value string) string {
	value = strings.ReplaceAll(value, "\\", "/")
	parts := make([]string, 0)
	for _, part := range strings.Split(value, "/") {
		if part == "" || part == "." {
			continue
		}
		if part == ".." {
			if len(parts) == 0 {
				return "../"
			}
			parts = parts[:len(parts)-1]
			continue
		}
		parts = append(parts, part)
	}
	return strings.Join(parts, "/")
}

func readZipFile(file *zip.File, limit int64) ([]byte, error) {
	reader, err := file.Open()
	if err != nil {
		return nil, err
	}
	defer reader.Close()
	body, err := io.ReadAll(io.LimitReader(reader, limit+1))
	if err != nil {
		return nil, err
	}
	if int64(len(body)) > limit {
		return nil, fmt.Errorf("패키지 내부 파일이 너무 큽니다: %s", file.Name)
	}
	return body, nil
}

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}

func writeJSONError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]any{"error": message})
}

func secureHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
		next.ServeHTTP(w, r)
	})
}

func openBrowser(url string) error {
	var command *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		command = exec.Command("rundll32", "url.dll,FileProtocolHandler", url)
	case "darwin":
		command = exec.Command("open", url)
	default:
		command = exec.Command("xdg-open", url)
	}
	return command.Start()
}
