//go:build !windows

package main

import (
	"errors"
	"os"
	"os/exec"
	"syscall"
)

// This file is for the tests on another system: there the shell itself refuses to run.

const nodeName = "node"

var errOnlyWindows = errors.New("This program runs on Windows alone.")

func openHeld(file string) (*os.File, error) { return os.Open(file) }

func thisAccount() (account, error) { return account{}, errOnlyWindows }

type accountSealer struct{}

func (accountSealer) seal([]byte, string) ([]byte, error)   { return nil, errOnlyWindows }
func (accountSealer) unseal([]byte, string) ([]byte, error) { return nil, errOnlyWindows }

type inGroup struct{ command *exec.Cmd }

func (p inGroup) wait() int { p.command.Wait(); return p.command.ProcessState.ExitCode() }
func (p inGroup) end()      { syscall.Kill(-p.command.Process.Pid, syscall.SIGKILL) }

func startProcess(s starting) (process, error) {
	command := exec.Command(s.file, s.words...)
	command.Env, command.Dir = s.environment, "/"
	command.Stdin, command.Stdout, command.Stderr = s.input, s.output, s.errors
	command.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
	return inGroup{command}, command.Start()
}
