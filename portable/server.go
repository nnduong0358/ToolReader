package main

import (
	"fmt"
	"log"
	"mime"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

const address = "http://localhost:4173"

func serveApp(root string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Host != "localhost:4173" && r.Host != "127.0.0.1:4173" {
			http.Error(w, "ToolReader is available on localhost only", http.StatusForbidden)
			return
		}

		route := r.URL.Path
		if route == "/converter" {
			http.Redirect(w, r, "/converter/", http.StatusPermanentRedirect)
			return
		}
		if strings.HasPrefix(route, "/converter/") || strings.HasPrefix(route, "/engines/writer/") || strings.HasPrefix(route, "/engines/x2t/") {
			w.Header().Set("Cross-Origin-Opener-Policy", "same-origin")
			w.Header().Set("Cross-Origin-Embedder-Policy", "require-corp")
		}

		switch {
		case route == "/converter/":
			route = "/converter/index.html"
		case route == "/" || route == "/settings" || route == "/dictionary" || route == "/drive" ||
			route == "/backup" || strings.HasPrefix(route, "/read/"):
			route = "/index.html"
		}
		name, err := filepath.Localize(strings.TrimPrefix(route, "/"))
		if err != nil {
			http.NotFound(w, r)
			return
		}
		file, err := os.Open(filepath.Join(root, name))
		if err != nil {
			http.NotFound(w, r)
			return
		}
		defer file.Close()
		info, err := file.Stat()
		if err != nil || !info.Mode().IsRegular() {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Cache-Control", "no-cache")
		http.ServeContent(w, r, info.Name(), info.ModTime(), file)
	}
}

func openBrowser() {
	var command *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		command = exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", address)
	case "darwin":
		command = exec.Command("open", address)
	default:
		command = exec.Command("xdg-open", address)
	}
	if err := command.Run(); err != nil {
		log.Printf("Open %s in your browser.", address)
	}
}

func main() {
	binary, err := os.Executable()
	if err != nil {
		log.Fatal(err)
	}
	root := filepath.Join(filepath.Dir(binary), "..", "dist")
	if _, err := os.Stat(filepath.Join(root, "index.html")); err != nil {
		log.Fatal("Extract the entire ToolReader ZIP before starting.")
	}
	for extension, contentType := range map[string]string{
		".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm",
	} {
		if err := mime.AddExtensionType(extension, contentType); err != nil {
			log.Fatal(err)
		}
	}
	listener, err := net.Listen("tcp4", "127.0.0.1:4173")
	if err != nil {
		log.Fatalf("Could not start ToolReader at %s: %v", address, err)
	}
	fmt.Printf("ToolReader · %s\nKeep this window open while reading. Press Ctrl+C to stop.\n", address)
	go openBrowser()
	server := &http.Server{Handler: serveApp(root), ReadHeaderTimeout: 5 * time.Second}
	log.Fatal(server.Serve(listener))
}
