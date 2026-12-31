package main

import (
	"bufio"
	"encoding/json"
	"errors"
	"io"
	"os"
	"time"
)

const (
	// patience is how long the program is given to end once told to: more than the 10 s it gives itself (limits.js
	// MACHINE_OFF_WAIT_MS).
	patience = 12 * time.Second
	// lastWords is how long what the program said last is waited for once it ended, where another process still holds its output.
	lastWords = time.Second
)

var errNotStarted = errors.New("Atelier's program could not be started: install Atelier again.")

// shell starts the program for one host.
type shell struct {
	bundle  bundle
	host    string
	account account
	// secrets is the store the program may ask, nil for none.
	secrets *secrets
	// errors is where the program's own words of a fault go.
	errors io.Writer
	// more is added to the program's environment, by a test alone.
	more []string
}

// run is the program started: its lines read, the shell's words written.
type run struct {
	process  process
	secrets  *secrets
	heard    func(line []byte)
	words    chan []byte
	over     chan struct{}
	code     int
	patience time.Duration
}

// start starts the program from checked bytes on the checked node. `heard` is handed each line the program says, in
// order, but for its asks of the store, which are answered here and handed on to nobody.
func (s shell) start(heard func(line []byte)) (*run, error) {
	program, err := s.bundle.openProgram()
	if err != nil {
		return nil, err
	}
	node, err := s.bundle.openNode()
	if err != nil {
		return nil, err
	}
	words, first, err := program.start("connect", "app", "--host", s.host)
	if err != nil {
		node.Close()
		return nil, err
	}
	var pipes [6]*os.File
	closeAll := func(files ...*os.File) {
		for _, file := range files {
			file.Close()
		}
	}
	for i := 0; i < len(pipes); i += 2 {
		if pipes[i], pipes[i+1], err = os.Pipe(); err != nil {
			closeAll(append(pipes[:i], node)...)
			return nil, errNotStarted
		}
	}
	itsInput, input, output, itsOutput, faults, itsFaults := pipes[0], pipes[1], pipes[2], pipes[3], pipes[4], pipes[5]
	started, err := startProcess(starting{node.Name(), words, append(programEnvironment(s.account, program.version()), s.more...), itsInput, itsOutput, itsFaults})
	closeAll(itsInput, itsOutput, itsFaults)
	if err != nil {
		closeAll(input, output, faults, node)
		return nil, errNotStarted
	}
	r := &run{process: started, secrets: s.secrets, heard: heard, words: make(chan []byte), over: make(chan struct{}), patience: patience}
	said := make(chan struct{})
	go r.write(input, first)
	go func() { defer close(said); r.read(output) }()
	go func() { io.Copy(s.errors, faults); faults.Close() }()
	go func() {
		r.code = started.wait()
		select {
		case <-said:
		case <-time.After(lastWords):
		}
		started.end()
		closeAll(input, node)
		close(r.over)
	}()
	return r, nil
}

// write gives the program `first`, then each word as it is said, until none is left to say or the program is over.
func (r *run) write(input *os.File, first []byte) {
	input.Write(first)
	for {
		select {
		case word := <-r.words:
			if word == nil {
				input.Close()
			} else {
				input.Write(word)
			}
		case <-r.over:
			return
		}
	}
}

func (r *run) read(output *os.File) {
	defer output.Close()
	for lines := bufio.NewReader(output); ; {
		line, err := lines.ReadBytes('\n')
		if err != nil {
			return
		}
		var o map[string]any
		if json.Unmarshal(line, &o) != nil || o == nil {
			continue
		}
		if o["state"] == "store" {
			r.say(map[string]any{"store": r.secrets.answer(o)})
		} else {
			r.heard(line)
		}
	}
}

// say says one object to the program, on a line of its own.
func (r *run) say(o map[string]any) {
	if line, err := json.Marshal(o); err == nil {
		r.hand(append(line, '\n'))
	}
}

// hand hands the writer a line, or with nil closes the program's input.
func (r *run) hand(line []byte) {
	select {
	case r.words <- line:
	case <-r.over:
	}
}

// end tells the program that the app ends, as the Mac's does, and ends it where it has not ended within its patience: →
// whether it ended by itself. Whatever it started is gone with it either way.
func (r *run) end() bool {
	late := time.AfterFunc(r.patience, r.process.end)
	r.say(map[string]any{"end": true})
	r.hand(nil)
	<-r.over
	return late.Stop()
}
