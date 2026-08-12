package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"mime"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"time"
)

const (
	listenAddress    = "127.0.0.1:41731"
	healthPath       = "/__alp_health"
	clientPingPath   = "/__alp_client/ping"
	clientClosePath  = "/__alp_client/close"
	clientTimeout    = 8 * time.Second
	emptyGrace       = 2 * time.Second
	startupIdleLimit = 60 * time.Second
	lifecyclePoll    = 500 * time.Millisecond
	lifecycleScript  = `<script type="module" src="/js/local-pc-lifecycle.js"></script>`
)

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

func validClientID(id string) bool {
	id = strings.TrimSpace(id)
	if id == "" || len(id) > 160 {
		return false
	}
	for _, r := range id {
		if (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') || (r >= '0' && r <= '9') || strings.ContainsRune("._:-", r) {
			continue
		}
		return false
	}
	return true
}

func (t *clientTracker) touch(id string, now time.Time) bool {
	if !validClientID(id) {
		return false
	}
	t.mu.Lock()
	defer t.mu.Unlock()
	t.clients[id] = now
	t.everSeen = true
	t.emptySince = time.Time{}
	return true
}

func (t *clientTracker) remove(id string, now time.Time) bool {
	if !validClientID(id) {
		return false
	}
	t.mu.Lock()
	defer t.mu.Unlock()
	delete(t.clients, id)
	if t.everSeen && len(t.clients) == 0 && t.emptySince.IsZero() {
		t.emptySince = now
	}
	return true
}

func (t *clientTracker) shouldShutdown(now time.Time) bool {
	t.mu.Lock()
	defer t.mu.Unlock()
	for id, lastSeen := range t.clients {
		if now.Sub(lastSeen) > clientTimeout {
			delete(t.clients, id)
		}
	}
	if len(t.clients) > 0 {
		t.emptySince = time.Time{}
		return false
	}
	if !t.everSeen {
		return now.Sub(t.startedAt) >= startupIdleLimit
	}
	if t.emptySince.IsZero() {
		t.emptySince = now
		return false
	}
	return now.Sub(t.emptySince) >= emptyGrace
}

func (t *clientTracker) snapshot() map[string]any {
	t.mu.Lock()
	defer t.mu.Unlock()
	return map[string]any{"everSeen": t.everSeen, "activeClients": len(t.clients), "emptySince": t.emptySince}
}

func bootstrapURL(origin string) string {
	return fmt.Sprintf("%s/platform.html?alpLocalSession=%x", origin, time.Now().UnixNano())
}

func main() {
	root, err := applicationRoot()
	if err != nil {
		log.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(root, "platform.html")); err != nil {
		log.Fatalf("platform.html을 찾을 수 없습니다: %s", root)
	}

	origin := "http://" + listenAddress
	if existingServer(origin) {
		_ = openBrowser(bootstrapURL(origin))
		return
	}

	tracker := newClientTracker()
	mux := http.NewServeMux()
	server := &http.Server{Addr: listenAddress, Handler: secureHeaders(mux), ReadHeaderTimeout: 5 * time.Second}
	var shutdownOnce sync.Once

	shutdown := func() {
		shutdownOnce.Do(func() {
			go func() {
				ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
				defer cancel()
				_ = server.Shutdown(ctx)
			}()
		})
	}

	mux.HandleFunc(healthPath, func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			w.Header().Set("Allow", "GET, HEAD")
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{
			"type": "alp-native-local-server", "schemaVersion": 2, "origin": origin,
			"root": root, "pid": os.Getpid(), "lifecycle": tracker.snapshot(),
		}, r.Method == http.MethodHead)
	})
	mux.HandleFunc(clientPingPath, func(w http.ResponseWriter, r *http.Request) {
		if !acceptLifecycleRequest(w, r, origin) {
			return
		}
		if !tracker.touch(r.URL.Query().Get("id"), time.Now()) {
			writeJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "error": "invalid-client-id"}, false)
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"ok": true}, false)
	})
	mux.HandleFunc(clientClosePath, func(w http.ResponseWriter, r *http.Request) {
		if !acceptLifecycleRequest(w, r, origin) {
			return
		}
		if !tracker.remove(r.URL.Query().Get("id"), time.Now()) {
			writeJSON(w, http.StatusBadRequest, map[string]any{"ok": false, "error": "invalid-client-id"}, false)
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"ok": true}, false)
	})
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		serveLocalFile(w, r, root)
	})

	listener, err := net.Listen("tcp", listenAddress)
	if err != nil {
		if existingServer(origin) {
			_ = openBrowser(bootstrapURL(origin))
			return
		}
		log.Fatalf("ALP 로컬 서버를 시작할 수 없습니다: %v", err)
	}

	go func() {
		ticker := time.NewTicker(lifecyclePoll)
		defer ticker.Stop()
		for range ticker.C {
			if tracker.shouldShutdown(time.Now()) {
				shutdown()
				return
			}
		}
	}()
	go func() {
		time.Sleep(200 * time.Millisecond)
		_ = openBrowser(bootstrapURL(origin))
	}()

	if err := server.Serve(listener); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatal(err)
	}
}

func applicationRoot() (string, error) {
	if configured := strings.TrimSpace(os.Getenv("ALP_ROOT")); configured != "" {
		return filepath.Abs(configured)
	}
	executable, err := os.Executable()
	if err != nil {
		return "", err
	}
	return filepath.Dir(executable), nil
}

func acceptLifecycleRequest(w http.ResponseWriter, r *http.Request, origin string) bool {
	if r.Method != http.MethodPost {
		w.Header().Set("Allow", "POST")
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return false
	}
	if requestOrigin := r.Header.Get("Origin"); requestOrigin != "" && requestOrigin != origin {
		http.Error(w, "forbidden", http.StatusForbidden)
		return false
	}
	return true
}

func serveLocalFile(w http.ResponseWriter, r *http.Request, root string) {
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		w.Header().Set("Allow", "GET, HEAD")
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	pathname := r.URL.Path
	if pathname == "/" {
		pathname = "/platform.html"
	}
	target, ok := safeTarget(root, pathname)
	if !ok {
		http.Error(w, "forbidden", http.StatusForbidden)
		return
	}
	info, err := os.Stat(target)
	if err != nil || !info.Mode().IsRegular() {
		http.NotFound(w, r)
		return
	}
	body, err := os.ReadFile(target)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	if strings.EqualFold(filepath.Ext(target), ".html") {
		body = injectLifecycle(body)
	}
	contentType := mime.TypeByExtension(strings.ToLower(filepath.Ext(target)))
	if contentType == "" {
		contentType = "application/octet-stream"
	}
	w.Header().Set("Content-Type", contentType)
	w.Header().Set("Content-Length", fmt.Sprintf("%d", len(body)))
	w.WriteHeader(http.StatusOK)
	if r.Method != http.MethodHead {
		_, _ = w.Write(body)
	}
}

func safeTarget(root, pathname string) (string, bool) {
	clean := filepath.Clean(filepath.FromSlash(strings.TrimPrefix(pathname, "/")))
	if clean == "." || filepath.IsAbs(clean) {
		return "", false
	}
	for _, segment := range strings.FieldsFunc(filepath.ToSlash(clean), func(r rune) bool { return r == '/' }) {
		if strings.HasPrefix(segment, ".") {
			return "", false
		}
	}
	target := filepath.Join(root, clean)
	relative, err := filepath.Rel(root, target)
	if err != nil || relative == ".." || strings.HasPrefix(relative, ".."+string(filepath.Separator)) {
		return "", false
	}
	return target, true
}

func injectLifecycle(body []byte) []byte {
	text := string(body)
	if strings.Contains(text, "/js/local-pc-lifecycle.js") {
		return body
	}
	lower := strings.ToLower(text)
	if index := strings.LastIndex(lower, "</body>"); index >= 0 {
		return []byte(text[:index] + lifecycleScript + "\n" + text[index:])
	}
	return append(body, []byte("\n"+lifecycleScript+"\n")...)
}

func writeJSON(w http.ResponseWriter, status int, value any, head bool) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if head {
		return
	}
	_ = json.NewEncoder(w).Encode(value)
}

func secureHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Cross-Origin-Resource-Policy", "same-origin")
		next.ServeHTTP(w, r)
	})
}

func existingServer(origin string) bool {
	client := &http.Client{Timeout: 700 * time.Millisecond}
	response, err := client.Get(origin + healthPath)
	if err != nil {
		return false
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		return false
	}
	body, _ := io.ReadAll(io.LimitReader(response.Body, 4096))
	return strings.Contains(string(body), "alp-native-local-server")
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
