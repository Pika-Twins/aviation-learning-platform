package main

import (
	"archive/zip"
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"testing"
)

func buildTestPack(t *testing.T, checksumOverride string) []byte {
	t.Helper()
	bank := []byte(`{"schemaVersion":"1.0.0","dataset":{"id":"TEST-BANK"},"questions":[{"id":"Q1"}]}`)
	sum := sha256.Sum256(bank)
	checksum := hex.EncodeToString(sum[:])
	if checksumOverride != "" {
		checksum = checksumOverride
	}
	manifest := fmt.Sprintf(`{"type":"alp-question-bank-package","schemaVersion":1,"packageId":"test-pack","packageVersion":"1.0.0","collection":{"id":"test","name":"Test"},"banks":[{"id":"TEST-BANK","title":"Test","data":"data/test.json","sha256":"%s","questionCount":1}]}`, checksum)
	var buffer bytes.Buffer
	writer := zip.NewWriter(&buffer)
	manifestFile, err := writer.Create("alp-pack.json")
	if err != nil { t.Fatal(err) }
	_, _ = manifestFile.Write([]byte(manifest))
	bankFile, err := writer.Create("data/test.json")
	if err != nil { t.Fatal(err) }
	_, _ = bankFile.Write(bank)
	if err := writer.Close(); err != nil { t.Fatal(err) }
	return buffer.Bytes()
}

func TestParsePackAcceptsVerifiedBank(t *testing.T) {
	parsed, err := parsePack(buildTestPack(t, ""))
	if err != nil { t.Fatal(err) }
	if parsed.Manifest.PackageID != "test-pack" { t.Fatalf("unexpected package id: %s", parsed.Manifest.PackageID) }
	if len(parsed.Banks) != 1 || len(parsed.BankMeta) != 1 { t.Fatal("expected one verified bank") }
}

func TestParsePackRejectsChecksumMismatch(t *testing.T) {
	if _, err := parsePack(buildTestPack(t, "deadbeef")); err == nil {
		t.Fatal("checksum mismatch must fail")
	}
}

func TestParsePackRejectsMissingManifest(t *testing.T) {
	var buffer bytes.Buffer
	writer := zip.NewWriter(&buffer)
	file, _ := writer.Create("data/test.json")
	_, _ = file.Write([]byte(`{}`))
	_ = writer.Close()
	if _, err := parsePack(buffer.Bytes()); err == nil {
		t.Fatal("missing manifest must fail")
	}
}
