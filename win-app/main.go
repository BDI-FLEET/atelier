// The Atelier app for Windows without its window (README.md): it starts the program the bundle beside it carries as the Mac's
// app does, on that program's wire (connect-app.js), and keeps its secrets (connect-store.js). At a terminal, and for a test:
//
//	atelier-shell run --host <host>
//
// prints each line the program says and says to it each line typed. The end of its input, or Ctrl-C, ends the program.
package main

import (
	"bufio"
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"os"
	"os/signal"
	"path/filepath"
	"syscall"
)

const usage = "usage: atelier-shell run --host <the address of your atelier, with its scheme>"

func main() {
	own, err := os.Executable()
	if err != nil {
		fmt.Fprintln(os.Stderr, errNotWhole)
		os.Exit(1)
	}
	os.Exit(command(os.Args[1:], bundleIn(filepath.Dir(own))))
}

func command(words []string, b bundle) int {
	flags := flag.NewFlagSet("run", flag.ContinueOnError)
	flags.SetOutput(io.Discard)
	host := flags.String("host", "", "")
	if len(words) == 0 || words[0] != "run" || flags.Parse(words[1:]) != nil || flags.NArg() > 0 || *host == "" {
		fmt.Fprintln(os.Stderr, usage)
		return 2
	}
	folder := hostFolder(*host)
	if folder == "" {
		fmt.Fprintf(os.Stderr, "%s is not an address Atelier can connect to.\n", *host)
		return 2
	}
	own, err := thisAccount()
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		return 1
	}
	r, err := shell{bundle: b, host: *host, account: own, secrets: secretsOf(own, folder, accountSealer{}), errors: os.Stderr}.start(func(line []byte) { os.Stdout.Write(line) })
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		return 1
	}

	enough := make(chan os.Signal, 1)
	signal.Notify(enough, os.Interrupt, syscall.SIGTERM)
	typed := make(chan struct{})
	go func() { defer close(typed); say(r, os.Stdin) }()
	select {
	case <-r.over:
	case <-enough:
	case <-typed:
	}
	if !r.end() {
		fmt.Fprintln(os.Stderr, "The program did not end when told to, so it was ended.")
		return 1
	}
	if r.code != 0 {
		fmt.Fprintf(os.Stderr, "The program ended on a fault, with the code %d.\n", r.code)
		return 1
	}
	return 0
}

// say says each line of `lines` to the program, until there is none.
func say(r *run, lines io.Reader) {
	for typed := bufio.NewScanner(lines); typed.Scan(); {
		var o map[string]any
		if json.Unmarshal(typed.Bytes(), &o) != nil || o == nil {
			fmt.Fprintln(os.Stderr, `Not said: a line is one JSON object, as {"connect":true}.`)
			continue
		}
		r.say(o)
	}
}
