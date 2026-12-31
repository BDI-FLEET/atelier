package main

import (
	"bufio"
	"crypto/rand"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"

	"golang.org/x/sys/windows"
)

const (
	shellRole = "as-the-shell"
	otherRole = "as-another-account"
	// throwaway names the variable that says this computer may be given a second account for a test.
	throwaway = "ATELIER_THROWAWAY_COMPUTER"
)

// TestMain lets this program stand in for the shell itself, and for a program of the second account.
func TestMain(m *testing.M) {
	switch {
	case len(os.Args) > 2 && os.Args[1] == shellRole:
		os.Exit(command(os.Args[3:], bundleIn(os.Args[2])))
	case len(os.Args) > 3 && os.Args[1] == otherRole:
		asAnotherAccount(os.Args[2], os.Args[3])
		os.Exit(0)
	}
	os.Exit(m.Run())
}

// forTheProgram is whom the real program is started for in a test: this account, its home a folder of the test's.
func forTheProgram(t *testing.T, home string) (account, sealer, []string) {
	of := must[account](t)(thisAccount())
	of.home, of.local = home, t.TempDir()
	return of, accountSealer{}, nil
}

func TestNodeIsHeld(t *testing.T) {
	asks(t, "Can nobody write, rename or remove the node while the shell holds it?")
	file := filepath.Join(t.TempDir(), nodeName)
	write(t, file, "bytes")
	held := must[*os.File](t)(openHeld(file))
	defer held.Close()
	if f, err := os.OpenFile(file, os.O_WRONLY, 0); err == nil {
		f.Close()
		t.Error("it was opened for writing")
	}
	if os.Rename(file, file+".old") == nil {
		t.Error("it was renamed")
	}
	if os.Remove(file) == nil {
		t.Error("it was removed")
	}
	saw(t, "each was refused; the other tests start node while it is held so")
}

func TestStartedWith(t *testing.T) {
	asks(t, "Is node started with this account's own variables of those named, and none of the shell's?")
	b := small(t, "console.log(JSON.stringify({ names: Object.keys(process.env), at: process.cwd() }));")
	t.Setenv("NODE_OPTIONS", "--no-such-switch")
	t.Setenv("ATELIER_NOT_HANDED_ON", "1")
	said := make(heard, 1)
	r := must[*run](t)(shell{bundle: b, host: "http://127.0.0.1", account: must[account](t)(thisAccount()), errors: os.Stderr}.start(said.take))
	defer r.end()
	o := said.next(t)
	var names []string
	for _, name := range o["names"].([]any) {
		names = append(names, name.(string))
	}
	known := append([]string{"HOME", "USERPROFILE", "ATELIER_APP_SHELL", "ATELIER_APP_WELCOME"}, handedOn...)
	for _, name := range names {
		if !slices.Contains(known, name) {
			t.Errorf("it was given %s", name)
		}
	}
	for _, name := range []string{"SystemRoot", "windir", "SystemDrive", "ProgramData", "ComSpec", "PATHEXT", "PATH", "TEMP"} {
		if !slices.Contains(names, name) {
			t.Errorf("it was not given %s", name)
		}
	}
	saw(t, "%s, in %v", strings.Join(names, ", "), o["at"])
}

func TestKilledHard(t *testing.T) {
	asks(t, "Killed hard, does the shell take node with it, and what node started apart from itself?")
	b := small(t, `import { spawn } from 'node:child_process';
const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { detached: true, stdio: 'ignore' });
child.unref();
console.log(JSON.stringify({ node: process.pid, child: child.pid }));
setInterval(() => {}, 1000);`)
	write(t, filepath.Join(b.folder, nodeName), string(must[[]byte](t)(os.ReadFile(b.node))))
	shell := exec.Command(must[string](t)(os.Executable()), shellRole, b.folder, "run", "--host", "http://127.0.0.1")
	must[io.WriteCloser](t)(shell.StdinPipe())
	lines := must[io.ReadCloser](t)(shell.StdoutPipe())
	shell.Stderr = os.Stderr
	if err := shell.Start(); err != nil {
		t.Fatal(err)
	}
	defer shell.Process.Kill()
	first := make(chan string, 1)
	go func() { line, _ := bufio.NewReader(lines).ReadString('\n'); first <- line }()
	var pids struct{ Node, Child uint32 }
	select {
	case line := <-first:
		if json.Unmarshal([]byte(line), &pids) != nil || pids.Node == 0 || pids.Child == 0 {
			t.Fatalf("the shell printed %q", line)
		}
	case <-time.After(time.Minute):
		t.Fatal("the shell printed nothing within a minute")
	}
	runs := map[string]windows.Handle{}
	for what, pid := range map[string]uint32{"node": pids.Node, "what node started": pids.Child} {
		runs[what] = must[windows.Handle](t)(windows.OpenProcess(windows.SYNCHRONIZE|windows.PROCESS_TERMINATE, false, pid))
		defer windows.CloseHandle(runs[what])
		if ended(runs[what], 0) {
			t.Fatalf("%s ended before the shell was killed", what)
		}
	}
	if err := shell.Process.Kill(); err != nil {
		t.Fatal(err)
	}
	for what, process := range runs {
		if !ended(process, 10*time.Second) {
			t.Errorf("%s still runs", what)
			windows.TerminateProcess(process, 1)
		}
	}
	saw(t, "both ran before, and were looked for up to 10 s after")
}

// ended is whether a process ended, waited for as long as `within`.
func ended(process windows.Handle, within time.Duration) bool {
	event, err := windows.WaitForSingleObject(process, uint32(within.Milliseconds()))
	return err == nil && event == windows.WAIT_OBJECT_0
}

// whoRuns is the identifier of the account this process runs as.
func whoRuns() string {
	user, err := windows.GetCurrentProcessToken().GetTokenUser()
	if err != nil {
		return ""
	}
	return user.User.Sid.String()
}

// found is what a program of the second account saw of the first one's file.
type found struct{ Account, File, Copy, Own string }

const opened = "opened"

// asAnotherAccount tries the file of secrets itself, then a copy of it that lies in `shared` for anyone to read, and seals
// and opens something of its own, so that a copy that does not open says something.
func asAnotherAccount(shared, file string) {
	said := func(err error) string {
		if err != nil {
			return err.Error()
		}
		return opened
	}
	about := filepath.Base(file)
	_, direct := os.ReadFile(file)
	sealed, copied := os.ReadFile(filepath.Join(shared, about))
	if copied == nil {
		_, copied = accountSealer{}.unseal(sealed, about)
	} else {
		copied = fmt.Errorf("the copy itself was not read: %w", copied)
	}
	own, sealing := accountSealer{}.seal([]byte("its own"), about)
	if sealing == nil {
		_, sealing = accountSealer{}.unseal(own, about)
	}
	text, _ := json.Marshal(found{whoRuns(), said(direct), said(copied), said(sealing)})
	os.WriteFile(filepath.Join(shared, "found.json"), text, 0o666)
}

func TestAnotherAccount(t *testing.T) {
	asks(t, "Does the file of secrets open again for this account, and not for a second one, nor a copy of it?")
	of := must[account](t)(thisAccount())
	kept := secretsOf(of, "test-"+strings.ToLower(rand.Text()), accountSealer{})
	secret := []byte(rand.Text())
	defer os.Remove(kept.file)
	if err := kept.put("seal.key", secret); err != nil {
		t.Fatal(err)
	}
	sealed := must[[]byte](t)(os.ReadFile(kept.file))
	if strings.Contains(string(sealed), string(secret)) {
		t.Fatal("the file holds the secret as it is")
	}
	if again := must[[]byte](t)(secretsOf(of, kept.host, accountSealer{}).get("seal.key")); string(again) != string(secret) {
		t.Fatal("this account did not get back what it kept")
	}
	saw(t, "this account gets back what it kept")
	if os.Getenv(throwaway) == "" {
		t.Skip("no second account is made here: ", throwaway, " is not set")
	}

	shared := must[string](t)(os.MkdirTemp(os.Getenv("PUBLIC"), "atelier-test-"))
	defer os.RemoveAll(shared)
	if said, err := exec.Command("icacls", shared, "/grant", "*S-1-1-0:(OI)(CI)M").CombinedOutput(); err != nil {
		t.Fatalf("the folder was not opened to the second account: %s", said)
	}
	program := filepath.Join(shared, "test.exe")
	write(t, program, string(must[[]byte](t)(os.ReadFile(must[string](t)(os.Executable())))))
	write(t, filepath.Join(shared, kept.host), string(sealed))
	script := exec.Command("powershell", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", `testdata\second-account.ps1`,
		"-Program", program, "-Words", fmt.Sprintf(`%s "%s" "%s"`, otherRole, shared, kept.file), "-Folder", shared)
	// a PSModulePath of PowerShell 7 names modules Windows PowerShell cannot load
	script.Env = slices.DeleteFunc(os.Environ(), func(entry string) bool { return strings.HasPrefix(strings.ToLower(entry), "psmodulepath=") })
	if said, err := script.CombinedOutput(); err != nil {
		t.Fatalf("no program of a second account ran: %s", said)
	}
	var other found
	if err := json.Unmarshal(must[[]byte](t)(os.ReadFile(filepath.Join(shared, "found.json"))), &other); err != nil {
		t.Fatal(err)
	}
	if other.Account == whoRuns() || other.Own != opened {
		t.Fatalf("the second account says nothing of the first one's file: is it another one: %t, its own sealing: %s", other.Account != whoRuns(), other.Own)
	}
	if other.File == opened || other.Copy == opened {
		t.Errorf("the second account opened it: the file: %s, a copy: %s", other.File, other.Copy)
	}
	saw(t, "a second account, which opens what it sealed itself: the file: %s; a copy laid out for it: %s", other.File, other.Copy)
}
