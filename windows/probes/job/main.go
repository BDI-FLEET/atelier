//go:build windows

// The three processes of probes 5 and 6: `job holder in` makes a job whose processes end as its last handle is closed,
// joins it, starts `job parent`, which starts `job grandchild`, and closes the job once a byte reaches its stdin;
// `job holder out` does the same with no job. Each prints its name and pid. None outlives lasting.
package main

import (
	"fmt"
	"os"
	"os/exec"
	"syscall"
	"time"
	"unsafe"
)

const (
	extendedLimitInformation = 9
	killOnJobClose           = 0x2000
	lasting                  = 2 * time.Minute
)

type basicLimits struct {
	perProcessUserTime, perJobUserTime int64
	flags                              uint32
	minWorkingSet, maxWorkingSet       uintptr
	activeProcesses                    uint32
	affinity                           uintptr
	priorityClass, schedulingClass     uint32
}

type extendedLimits struct {
	basic                                                basicLimits
	io                                                   [6]uint64
	processMemory, jobMemory, peakProcess, peakJobMemory uintptr
}

var (
	kernel32                 = syscall.NewLazyDLL("kernel32.dll")
	createJobObject          = kernel32.NewProc("CreateJobObjectW")
	setInformationJobObject  = kernel32.NewProc("SetInformationJobObject")
	assignProcessToJobObject = kernel32.NewProc("AssignProcessToJobObject")
)

func fail(what string, err error) {
	fmt.Fprintf(os.Stderr, "%s: %v\n", what, err)
	os.Exit(1)
}

func jobOfItsOwn() syscall.Handle {
	job, _, err := createJobObject.Call(0, 0)
	if job == 0 {
		fail("no job could be made", err)
	}
	limits := extendedLimits{basic: basicLimits{flags: killOnJobClose}}
	if ok, _, err := setInformationJobObject.Call(job, extendedLimitInformation, uintptr(unsafe.Pointer(&limits)), unsafe.Sizeof(limits)); ok == 0 {
		fail("the job could not be told to end its processes as it closes", err)
	}
	self, err := syscall.GetCurrentProcess()
	if err != nil {
		fail("this process has no handle of its own", err)
	}
	if ok, _, err := assignProcessToJobObject.Call(job, uintptr(self)); ok == 0 {
		fail("the holder could not join the job", err)
	}
	return syscall.Handle(job)
}

func start(role string) {
	self, err := os.Executable()
	if err != nil {
		fail("this program has no path", err)
	}
	next := exec.Command(self, role)
	next.Stdout, next.Stderr = os.Stdout, os.Stderr
	if err := next.Start(); err != nil {
		fail("the "+role+" could not be started", err)
	}
}

func main() {
	if len(os.Args) < 2 {
		fail("no role was named", os.ErrInvalid)
	}
	role := os.Args[1]
	fmt.Println(role, os.Getpid())
	switch role {
	case "holder":
		inJob := len(os.Args) > 2 && os.Args[2] == "in"
		var job syscall.Handle
		if inJob {
			job = jobOfItsOwn()
		}
		start("parent")
		if n, _ := os.Stdin.Read(make([]byte, 1)); n == 1 && inJob {
			if err := syscall.CloseHandle(job); err != nil {
				fail("the job could not be closed", err)
			}
		}
	case "parent":
		start("grandchild")
	case "grandchild":
	default:
		fail(role, os.ErrInvalid)
	}
	time.Sleep(lasting)
}
