package main

import (
	"strings"
	"testing"
	"time"
)

func TestClientTrackerWaitsForAllClients(t *testing.T) {
	tracker := &clientTracker{clients: map[string]time.Time{}, startedAt: time.Unix(0, 0)}
	now := time.Unix(100, 0)
	if !tracker.touch("tab-a", now) || !tracker.touch("tab-b", now) {
		t.Fatal("expected valid clients")
	}
	if !tracker.remove("tab-a", now.Add(time.Second)) {
		t.Fatal("expected tab-a removal")
	}
	if tracker.shouldShutdown(now.Add(4 * time.Second)) {
		t.Fatal("server must stay alive while tab-b is active")
	}
	if !tracker.remove("tab-b", now.Add(5*time.Second)) {
		t.Fatal("expected tab-b removal")
	}
	if tracker.shouldShutdown(now.Add(6 * time.Second)) {
		t.Fatal("server must honor empty grace period")
	}
	if !tracker.shouldShutdown(now.Add(8 * time.Second)) {
		t.Fatal("server should stop after final client closes")
	}
}

func TestClientTrackerExpiresStaleClient(t *testing.T) {
	tracker := &clientTracker{clients: map[string]time.Time{}, startedAt: time.Unix(0, 0)}
	now := time.Unix(100, 0)
	tracker.touch("tab-a", now)
	if tracker.shouldShutdown(now.Add(clientTimeout + time.Second)) {
		t.Fatal("first stale sweep should start empty grace, not stop immediately")
	}
	if !tracker.shouldShutdown(now.Add(clientTimeout + emptyGrace + 2*time.Second)) {
		t.Fatal("stale browser client should eventually stop the server")
	}
}

func TestInjectLifecycle(t *testing.T) {
	input := []byte("<!doctype html><html><body><h1>ALP</h1></body></html>")
	output := string(injectLifecycle(input))
	if !strings.Contains(output, "/js/local-pc-lifecycle.js") {
		t.Fatal("lifecycle script was not injected")
	}
	if strings.Count(output, "/js/local-pc-lifecycle.js") != 1 {
		t.Fatal("lifecycle script must only be injected once")
	}
	if strings.Count(string(injectLifecycle([]byte(output))), "/js/local-pc-lifecycle.js") != 1 {
		t.Fatal("repeat injection must remain idempotent")
	}
}

func TestSafeTargetRejectsTraversalAndHiddenFiles(t *testing.T) {
	root := t.TempDir()
	if _, ok := safeTarget(root, "/platform.html"); !ok {
		t.Fatal("normal asset path should be accepted")
	}
	if _, ok := safeTarget(root, "/../secret.txt"); ok {
		t.Fatal("path traversal should be rejected")
	}
	if _, ok := safeTarget(root, "/.git/config"); ok {
		t.Fatal("hidden paths should be rejected")
	}
}
