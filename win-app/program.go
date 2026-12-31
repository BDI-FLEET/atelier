package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"runtime"
	"slices"
	"strconv"
	"strings"
)

var (
	errNotWhole = errors.New("This copy of Atelier is not whole, so nothing was started: install Atelier again.")
	errNode     = errors.New("Atelier's own node is not the one it came with, so nothing was started: install Atelier again.")
	errNodeOpen = errors.New("Atelier's own node could not be opened, or another program is changing it, so nothing was started: try again, or install Atelier again.")
	errProgram  = errors.New("Atelier's program changed on the disk, so nothing was started: install Atelier again.")
)

// bundle is what bundle.mjs lays out beside the shell.
type bundle struct {
	folder string
	// node is the file of the node that is started, folder's own but in a test.
	node string
}

func bundleIn(folder string) bundle { return bundle{folder, filepath.Join(folder, nodeName)} }

// pins reads one of the bundle's files of pins: a key=value a line, # before a remark.
func (b bundle) pins(name string) (map[string]string, error) {
	text, err := os.ReadFile(filepath.Join(b.folder, name))
	if err != nil {
		return nil, errNotWhole
	}
	pins := map[string]string{}
	for line := range strings.Lines(string(text)) {
		if key, value, found := strings.Cut(strings.TrimSpace(line), "="); found && !strings.HasPrefix(key, "#") {
			pins[key] = value
		}
	}
	return pins, nil
}

// openNode opens the node, once its bytes are found to be the pinned ones, so that nobody changes or replaces it until the
// file is closed.
func (b bundle) openNode() (*os.File, error) {
	pins, err := b.pins("node.pin")
	if err != nil {
		return nil, err
	}
	processor := map[string]string{"amd64": "x64", "arm64": "arm64"}[runtime.GOARCH]
	node, err := openHeld(b.node)
	if err != nil {
		return nil, errNodeOpen
	}
	sum := sha256.New()
	if _, err := io.Copy(sum, node); err != nil {
		node.Close()
		return nil, errNodeOpen
	}
	if pin := pins[processor]; pin == "" || hex.EncodeToString(sum.Sum(nil)) != pin {
		node.Close()
		return nil, errNode
	}
	return node, nil
}

// program is what node runs: the script it runs first, and the program's files by their paths with "/", each read once.
// The pins are held to these bytes and node is given these bytes, so a file changed later is no part of what runs.
type program struct {
	folder, script string
	files          map[string][]byte
}

func (b bundle) openProgram() (*program, error) {
	pins, err := b.pins("program.pin")
	if err != nil {
		return nil, err
	}
	script, err := os.ReadFile(filepath.Join(b.folder, "node-start.cjs"))
	if err != nil {
		return nil, errNotWhole
	}
	folder := filepath.Join(b.folder, "program")
	files, err := filesUnder(folder)
	if err != nil {
		return nil, errNotWhole
	}
	p := &program{folder, string(script), files}
	if sha256Of(script) != pins["start"] || p.digest() != pins["program"] {
		return nil, errProgram
	}
	if p.version() == "" {
		return nil, errNotWhole
	}
	return p, nil
}

func filesUnder(folder string) (map[string][]byte, error) {
	files := map[string][]byte{}
	return files, filepath.WalkDir(folder, func(path string, entry fs.DirEntry, err error) error {
		if err != nil || entry.IsDir() {
			return err
		}
		if !entry.Type().IsRegular() {
			return errNotWhole
		}
		name, err := filepath.Rel(folder, path)
		if err != nil {
			return err
		}
		files[filepath.ToSlash(name)], err = os.ReadFile(path)
		return err
	})
}

func sha256Of(b []byte) string { sum := sha256.Sum256(b); return hex.EncodeToString(sum[:]) }

// digest is connect-program.js treeDigest.
func (p *program) digest() string {
	names := make([]string, 0, len(p.files))
	for name := range p.files {
		names = append(names, name)
	}
	slices.Sort(names)
	var lines bytes.Buffer
	for _, name := range names {
		lines.WriteString(name + "\x00" + sha256Of(p.files[name]) + "\n")
	}
	return sha256Of(lines.Bytes())
}

// version is the program's, and so the shell's: the two are built together. The program asks a shell older than
// limits.js APP_STORE_SINCE for no store and keeps its secrets in files, so one that says no version is not started.
func (p *program) version() string {
	var manifest struct{ Version string }
	json.Unmarshal(p.files["package.json"], &manifest)
	return manifest.Version
}

// start is what node is started with to run the program with its own words, and what it reads first (node-start.cjs).
func (p *program) start(words ...string) (all []string, first []byte, err error) {
	first, err = json.Marshal(p.files)
	return append([]string{"--disable-sigusr1", "--eval", p.script, "--", p.folder, strconv.Itoa(len(first))}, words...), first, err
}
