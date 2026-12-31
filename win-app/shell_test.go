package main

import (
	"bytes"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"maps"
	"os"
	"os/exec"
	"path/filepath"
	"reflect"
	"runtime"
	"slices"
	"strings"
	"testing"
	"time"
)

// The words findings.mjs gathers of each test: what it asks, and what was seen.
func asks(t *testing.T, question string)        { t.Helper(); t.Log("ASKED " + question) }
func saw(t *testing.T, format string, a ...any) { t.Helper(); t.Logf("SAW "+format, a...) }

func must[T any](t *testing.T) func(T, error) T {
	return func(v T, err error) T {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
		return v
	}
}

func write(t *testing.T, file, text string) {
	t.Helper()
	if err := errors.Join(os.MkdirAll(filepath.Dir(file), 0o755), os.WriteFile(file, []byte(text), 0o755)); err != nil {
		t.Fatal(err)
	}
}

// theNode is this computer's own node.
func theNode(t *testing.T) string {
	t.Helper()
	said, err := exec.Command("node", "-p", "process.execPath").Output()
	if err != nil {
		t.Skip("there is no node on this computer to start: ", err)
	}
	return strings.TrimSpace(string(said))
}

// pinOf is a file of pins that names `node` for this processor.
func pinOf(t *testing.T, node string) string {
	t.Helper()
	processor := map[string]string{"amd64": "x64"}[runtime.GOARCH]
	if processor == "" {
		processor = runtime.GOARCH
	}
	return fmt.Sprintf("# a test's\n%s=%s\n", processor, sha256Of(must[[]byte](t)(os.ReadFile(node))))
}

// small is a bundle whose program is one file, `cli`, run on this computer's node.
func small(t *testing.T, cli string) bundle {
	t.Helper()
	b := bundle{t.TempDir(), theNode(t)}
	script := string(must[[]byte](t)(os.ReadFile("../mac-app/node-start.cjs")))
	write(t, filepath.Join(b.folder, "node-start.cjs"), script)
	write(t, filepath.Join(b.folder, "program", "cli.js"), cli)
	write(t, filepath.Join(b.folder, "program", "package.json"), `{"type":"module","version":"1.2.3"}`)
	p := program{files: must[map[string][]byte](t)(filesUnder(filepath.Join(b.folder, "program")))}
	write(t, filepath.Join(b.folder, "program.pin"), "start="+sha256Of([]byte(script))+"\nprogram="+p.digest()+"\n")
	write(t, filepath.Join(b.folder, "node.pin"), pinOf(t, b.node))
	return b
}

// heard gathers what a run says.
type heard chan map[string]any

func (h heard) take(line []byte) {
	var o map[string]any
	json.Unmarshal(line, &o)
	h <- o
}
func (h heard) next(t *testing.T) map[string]any {
	t.Helper()
	select {
	case o := <-h:
		return o
	case <-time.After(30 * time.Second):
		t.Fatal("the program said nothing within 30 s")
		return nil
	}
}

func TestHostFolder(t *testing.T) {
	asks(t, "Has each host the folder name the program and the Mac's app give it?")
	var hosts [][2]*string
	if err := json.Unmarshal(must[[]byte](t)(os.ReadFile("../mac-app/host-folders.json")), &hosts); err != nil {
		t.Fatal(err)
	}
	for _, h := range hosts {
		want := ""
		if h[1] != nil {
			want = *h[1]
		}
		if got := hostFolder(*h[0]); got != want {
			t.Errorf("%s: %q, not %q", *h[0], got, want)
		}
	}
	saw(t, "%d hosts of mac-app/host-folders.json", len(hosts))
}

func TestEnvironment(t *testing.T) {
	asks(t, "Is the program given only the variables named for it?")
	got := programEnvironment(account{home: "/hers", environment: []string{"Path=/bin", "SYSTEMROOT=/system", "NODE_OPTIONS=--require /x", "ATELIER_HOST=another", "HOME=/another", "BROWSER=/x", "=C:=C:\\"}}, "1.2.3")
	want := []string{"ATELIER_APP_SHELL=1.2.3", "ATELIER_APP_WELCOME=1", "HOME=/hers", "PATH=/bin", "SystemRoot=/system", "USERPROFILE=/hers"}
	if !slices.Equal(got, want) {
		t.Fatalf("%q, not %q", got, want)
	}
	saw(t, "a switch of node's, another home and an unknown variable stay behind")
}

// A changed node here still runs, and the program leaves a mark, so one that was started after all is seen.
func TestNothingStartsUnlessWhole(t *testing.T) {
	asks(t, "Is nothing started where the node, the program or what node runs first is not the pinned one?")
	for _, c := range []struct {
		what   string
		change func(b *bundle)
		says   error
	}{
		{"a node with one byte more", func(b *bundle) {
			other := filepath.Join(b.folder, "other-"+nodeName)
			write(t, other, string(must[[]byte](t)(os.ReadFile(b.node)))+"x")
			b.node = other
		}, errNode},
		{"a node with no pin for this processor", func(b *bundle) { write(t, filepath.Join(b.folder, "node.pin"), "version=1.2.3\n") }, errNode},
		{"no node", func(b *bundle) { b.node = filepath.Join(b.folder, "none") }, errNodeOpen},
		{"a changed program", func(b *bundle) { write(t, filepath.Join(b.folder, "program", "beside.js"), "") }, errProgram},
		{"a changed first script", func(b *bundle) { write(t, filepath.Join(b.folder, "node-start.cjs"), "") }, errProgram},
		{"no pins", func(b *bundle) { b.folder = filepath.Join(b.folder, "none") }, errNotWhole},
	} {
		mark := filepath.Join(t.TempDir(), "mark")
		quoted := must[[]byte](t)(json.Marshal(mark))
		b := small(t, "import fs from 'node:fs'; fs.writeFileSync("+string(quoted)+", '')")
		c.change(&b)
		of, _, _ := forTheProgram(t, t.TempDir())
		_, err := shell{bundle: b, host: "http://127.0.0.1", account: of, errors: io.Discard}.start(func([]byte) {})
		if _, there := os.Stat(mark); err != c.says || there == nil {
			t.Errorf("%s: %v, a mark left: %t", c.what, err, there == nil)
			continue
		}
		saw(t, "%s: %q", c.what, err)
	}
}

// openly stands in for Windows' own sealing: what it seals names whom it was sealed about, and opens for that alone.
type openly struct{ refuses bool }

func (o openly) seal(plain []byte, about string) ([]byte, error) {
	if o.refuses {
		return nil, errors.New("it does not seal now")
	}
	return []byte(about + "\n" + base64.StdEncoding.EncodeToString(plain)), nil
}
func (openly) unseal(sealed []byte, about string) ([]byte, error) {
	whose, text, _ := strings.Cut(string(sealed), "\n")
	if whose != about {
		return nil, errors.New("sealed about another")
	}
	return base64.StdEncoding.DecodeString(text)
}

func TestStore(t *testing.T) {
	asks(t, "Is each ask of the store answered as the Mac's app answers it, and its file written whole or not at all?")
	of := account{local: t.TempDir()}
	s := secretsOf(of, "atelier.example.com", openly{})
	secret := base64.StdEncoding.EncodeToString([]byte(rand.Text()))
	answered := func(s *secrets, ask, want string) {
		t.Helper()
		var o, w map[string]any
		json.Unmarshal([]byte(ask), &o)
		json.Unmarshal([]byte(want), &w)
		var got map[string]any
		json.Unmarshal(must[[]byte](t)(json.Marshal(s.answer(o))), &got)
		if why, _ := got["why"].(string); w["why"] == "" && why != "" {
			got["why"] = ""
		}
		if !reflect.DeepEqual(got, w) {
			t.Errorf("%s: %v, not %s", ask, got, want)
		}
	}
	answered(s, `{"state":"store","id":1}`, `{"id":1,"done":true}`)
	answered(s, `{"id":2,"get":"seal.key"}`, `{"id":2,"value":null}`)
	answered(s, `{"id":3,"put":"seal.key","value":"`+secret+`"}`, `{"id":3,"done":true}`)
	answered(s, `{"id":4,"put":"machine-key","value":"AAEC/w=="}`, `{"id":4,"done":true}`)
	answered(secretsOf(of, "atelier.example.com", openly{}), `{"id":5,"get":"seal.key"}`, `{"id":5,"value":"`+secret+`"}`)
	answered(secretsOf(of, "localhost-4100", openly{}), `{"id":6,"get":"seal.key"}`, `{"id":6,"value":null}`)
	answered(s, `{"id":7,"forget":"machine-key"}`, `{"id":7,"done":true}`)
	answered(s, `{"id":8,"get":"machine-key"}`, `{"id":8,"value":null}`)
	for _, ask := range []string{`"get":"programs"`, `"get":"../x"`, `"put":"programs","value":"AA=="`, `"put":"seal.key","value":""`, `"put":"seal.key","value":"?"`, `"forget":5`, `"get":null`} {
		answered(s, `{"id":9,`+ask+`}`, `{"id":9,"why":""}`)
	}
	answered(s, `{"get":"seal.key"}`, `{}`)
	answered(nil, `{"id":10,"get":"seal.key"}`, `{"id":10,"none":true}`)

	before := must[[]byte](t)(os.ReadFile(s.file))
	s.sealer = openly{refuses: true}
	answered(s, `{"id":11,"put":"machine-key","value":"AA=="}`, `{"id":11,"why":""}`)
	if !bytes.Equal(before, must[[]byte](t)(os.ReadFile(s.file))) {
		t.Error("a value that could not be sealed changed the file")
	}
	s.sealer = openly{}
	write(t, filepath.Join(filepath.Dir(s.file), "localhost-4100"), string(before))
	answered(secretsOf(of, "localhost-4100", openly{}), `{"id":12,"get":"seal.key"}`, `{"id":12,"why":""}`)
	answered(secretsOf(of, "localhost-4100", openly{}), `{"id":13,"put":"seal.key","value":"AA=="}`, `{"id":13,"why":""}`)
	answered(s, `{"id":14,"forget":"seal.key"}`, `{"id":14,"done":true}`)
	left := must[[]os.DirEntry](t)(os.ReadDir(filepath.Dir(s.file)))
	if len(left) != 1 {
		t.Errorf("the file outlives its last value, or one half written is left: %v", left)
	}
	saw(t, "put, got, forgotten by name and host; a file of another host's is a fault, neither read nor written over")
}

// The real program, its package made and laid out as a bundle's is, started as the Mac's app starts it: with no sign-in kept
// it asks the store and then her press, before it asks any host anything. The host named is this computer, at a port
// nothing listens at.
func TestFirstWords(t *testing.T) {
	asks(t, "Does the shell start the real program, and do the two exchange their first words?")
	node, top := theNode(t), t.TempDir()
	pins := filepath.Join(top, "node.pin")
	write(t, pins, pinOf(t, node))
	folder := filepath.Join(top, "bundle")
	own := must[string](t)(os.Executable())
	if said, err := exec.Command(node, "bundle.mjs", own, node, pins, folder).CombinedOutput(); err != nil {
		t.Fatalf("no bundle was made: %s", said)
	}
	home := filepath.Join(top, "home")
	write(t, filepath.Join(home, "a file"), "")
	of, by, more := forTheProgram(t, home)
	const host = "http://127.0.0.1:9"
	kept := secretsOf(of, hostFolder(host), by)
	var faults bytes.Buffer
	said := make(heard, 16)
	r := must[*run](t)(shell{bundle: bundle{folder, node}, host: host, account: of, secrets: kept, errors: &faults, more: more}.start(said.take))
	defer r.process.end()
	if first := said.next(t); first["state"] != "welcome" {
		t.Fatalf("the program said %v first, not its welcome: %s", first, &faults)
	}
	values, err := kept.values()
	if err != nil || len(values["seal.key"]) != 32 {
		t.Fatalf("the store holds %v once the program welcomes her: %v", slices.Collect(maps.Keys(values)), err)
	}
	r.say(map[string]any{"busy": true})
	if o := said.next(t); o["state"] != "busy" || o["now"] != false {
		t.Fatalf("asked whether anything runs, the program said %v", o)
	}
	if !r.end() || r.code != 0 {
		t.Fatalf("told to end, the program ended with the code %d: %s", r.code, &faults)
	}
	if o := said.next(t); o["state"] != "ended" {
		t.Fatalf("the program's last word was %v", o)
	}
	saw(t, "it asked the store and kept its seal there, said welcome, answered busy, and ended when told to")
}

func TestEnds(t *testing.T) {
	asks(t, "Is a program that does not end when told to ended?")
	b := small(t, "setInterval(() => {}, 1000); console.log(JSON.stringify({ state: 'line' }));")
	of, _, _ := forTheProgram(t, t.TempDir())
	said := make(heard, 1)
	r := must[*run](t)(shell{bundle: b, host: "http://127.0.0.1", account: of, errors: io.Discard}.start(said.take))
	said.next(t)
	r.patience = 200 * time.Millisecond
	if r.end() {
		t.Fatal("it ended by itself")
	}
	saw(t, "it was ended once it was waited for, here %s", r.patience)
}
