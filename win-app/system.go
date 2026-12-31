package main

import "os"

// What only the system can do lies in system_windows.go. system_other.go stands in for it on any other system, for the
// tests there: beside these it gives nodeName, openHeld, startProcess, thisAccount and accountSealer.

// account is the one this program runs as, as the system's own record names it: its home, its folder for what programs
// keep on this computer, and its variables, read anew.
type account struct {
	home, local string
	environment []string
}

// sealer seals bytes so that they open for this account alone, on this computer, and only when asked for the same `about`.
type sealer interface {
	seal(plain []byte, about string) ([]byte, error)
	unseal(sealed []byte, about string) ([]byte, error)
}

// starting is a program to start: its whole path, its words, everything of its environment, and its standard files.
type starting struct {
	file                  string
	words, environment    []string
	input, output, errors *os.File
}

// process is a program started together with everything it starts later: none of it outlives this program, however this
// one ends.
type process interface {
	// wait waits until the program itself ended: → its exit code.
	wait() int
	// end ends the program and everything it started that still runs, now.
	end()
}
