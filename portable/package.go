package main

import (
	"archive/zip"
	"io"
	"io/fs"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
)

func addFile(archive *zip.Writer, filename, entry string, mode fs.FileMode) error {
	input, err := os.Open(filename)
	if err != nil {
		return err
	}
	defer input.Close()
	header := &zip.FileHeader{Name: entry, Method: zip.Deflate}
	header.SetMode(mode)
	output, err := archive.CreateHeader(header)
	if err != nil {
		return err
	}
	_, err = io.Copy(output, input)
	return err
}

func buildZip(staging string) error {
	output, err := os.Create(filepath.Join(staging, "ToolReader.zip"))
	if err != nil {
		return err
	}
	defer output.Close()
	archive := zip.NewWriter(output)

	for _, system := range []string{"windows", "darwin", "linux"} {
		for _, architecture := range []string{"amd64", "arm64"} {
			name := "toolreader-" + system + "-" + architecture
			if system == "windows" {
				name += ".exe"
			}
			binary := filepath.Join(staging, name)
			command := exec.Command("go", "build", "-trimpath", "-ldflags=-s -w", "-o", binary, "portable/server.go")
			command.Env = append(os.Environ(), "CGO_ENABLED=0", "GOOS="+system, "GOARCH="+architecture)
			command.Stdout, command.Stderr = os.Stdout, os.Stderr
			log.Printf("Building %s", name)
			if err := command.Run(); err != nil {
				return err
			}
			if err := addFile(archive, binary, "ToolReader/bin/"+name, 0755); err != nil {
				return err
			}
		}
	}

	for _, name := range []string{"Start-Windows.cmd", "Start-macOS.command", "Start-Linux.sh", "START.txt"} {
		mode := fs.FileMode(0755)
		if strings.HasSuffix(name, ".txt") {
			mode = 0644
		}
		if err := addFile(archive, filepath.Join("portable", name), "ToolReader/"+name, mode); err != nil {
			return err
		}
	}
	if err := addFile(archive, filepath.Join(runtime.GOROOT(), "LICENSE"), "ToolReader/licenses/Go-LICENSE.txt", 0644); err != nil {
		return err
	}
	err = filepath.WalkDir("dist", func(path string, entry fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if entry.IsDir() {
			return nil
		}
		return addFile(archive, path, "ToolReader/"+filepath.ToSlash(path), 0644)
	})
	if err != nil {
		return err
	}
	if err := archive.Close(); err != nil {
		return err
	}
	return output.Close()
}

func createPackage() error {
	if _, err := os.Stat(filepath.Join("dist", "index.html")); err != nil {
		return err
	}
	if err := os.MkdirAll("build", 0755); err != nil {
		return err
	}
	staging, err := os.MkdirTemp("build", ".toolreader-")
	if err != nil {
		return err
	}
	defer os.RemoveAll(staging)
	if err := buildZip(staging); err != nil {
		return err
	}
	return os.Rename(filepath.Join(staging, "ToolReader.zip"), filepath.Join("build", "ToolReader.zip"))
}

func main() {
	if err := createPackage(); err != nil {
		log.Fatal(err)
	}
	log.Print("Created build/ToolReader.zip")
}
