package main

import (
	"bytes"
	"os"
	"runtime"
	"sync"
	"unsafe"

	"golang.org/x/sys/windows"
)

const nodeName = "node.exe"

// procThreadAttributeJobList is PROC_THREAD_ATTRIBUTE_JOB_LIST of winbase.h, the jobs a process is made in.
const procThreadAttributeJobList = 0x0002000D

// openHeld opens a file for reading and lets others read it alone, so nobody writes, renames or removes it until it is closed.
func openHeld(file string) (*os.File, error) {
	name, err := windows.UTF16PtrFromString(file)
	if err != nil {
		return nil, err
	}
	handle, err := windows.CreateFile(name, windows.GENERIC_READ, windows.FILE_SHARE_READ, nil, windows.OPEN_EXISTING, windows.FILE_ATTRIBUTE_NORMAL, 0)
	if err != nil {
		return nil, err
	}
	return os.NewFile(uintptr(handle), file), nil
}

// inJob is a process made in a job of its own. The one handle of that job is this program's and is inherited by none, so
// it closes with this program at the latest, and the job ends everything in it as it closes.
type inJob struct {
	job, process windows.Handle
	ended        sync.Once
}

func (p *inJob) wait() int {
	defer windows.CloseHandle(p.process)
	var code uint32
	if _, err := windows.WaitForSingleObject(p.process, windows.INFINITE); err != nil {
		return -1
	}
	if err := windows.GetExitCodeProcess(p.process, &code); err != nil {
		return -1
	}
	return int(code)
}

func (p *inJob) end() { p.ended.Do(func() { windows.CloseHandle(p.job) }) }

func newJob() (windows.Handle, error) {
	job, err := windows.CreateJobObject(nil, nil)
	if err != nil {
		return 0, err
	}
	limits := windows.JOBOBJECT_EXTENDED_LIMIT_INFORMATION{
		BasicLimitInformation: windows.JOBOBJECT_BASIC_LIMIT_INFORMATION{LimitFlags: windows.JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE},
	}
	var still runtime.Pinner // the call takes the address as a number, which keeps nothing in its place
	still.Pin(&limits)
	defer still.Unpin()
	if _, err := windows.SetInformationJobObject(job, windows.JobObjectExtendedLimitInformation, uintptr(unsafe.Pointer(&limits)), uint32(unsafe.Sizeof(limits))); err != nil {
		windows.CloseHandle(job)
		return 0, err
	}
	return job, nil
}

// startProcess makes the process already in its job, so there is no moment in which it, or anything it starts, is outside.
// It inherits its three standard files alone and opens no window. It starts in the system's own folder, where no program
// without an administrator's rights can put a file.
func startProcess(s starting) (process, error) {
	folder, err := windows.GetSystemDirectory()
	if err != nil {
		return nil, err
	}
	var texts [3]*uint16
	for i, text := range []string{s.file, windows.ComposeCommandLine(append([]string{s.file}, s.words...)), folder} {
		if texts[i], err = windows.UTF16PtrFromString(text); err != nil {
			return nil, err
		}
	}
	var environment []uint16
	for _, entry := range s.environment {
		text, err := windows.UTF16FromString(entry)
		if err != nil {
			return nil, err
		}
		environment = append(environment, text...)
	}
	environment = append(environment, 0)

	attributes, err := windows.NewProcThreadAttributeList(2)
	if err != nil {
		return nil, err
	}
	defer attributes.Delete()
	files := make([]windows.Handle, 0, 3)
	defer func() {
		for _, file := range files {
			windows.CloseHandle(file)
		}
	}()
	self := windows.CurrentProcess()
	for _, file := range []*os.File{s.input, s.output, s.errors} {
		var copied windows.Handle
		if err := windows.DuplicateHandle(self, windows.Handle(file.Fd()), self, &copied, 0, true, windows.DUPLICATE_SAME_ACCESS); err != nil {
			return nil, err
		}
		files = append(files, copied)
	}
	if err := attributes.Update(windows.PROC_THREAD_ATTRIBUTE_HANDLE_LIST, unsafe.Pointer(&files[0]), uintptr(len(files))*unsafe.Sizeof(files[0])); err != nil {
		return nil, err
	}
	job, err := newJob()
	if err != nil {
		return nil, err
	}
	jobs := []windows.Handle{job}
	if err := attributes.Update(procThreadAttributeJobList, unsafe.Pointer(&jobs[0]), unsafe.Sizeof(jobs[0])); err != nil {
		windows.CloseHandle(job)
		return nil, err
	}

	about := windows.StartupInfoEx{ProcThreadAttributeList: attributes.List()}
	about.Cb, about.Flags = uint32(unsafe.Sizeof(about)), windows.STARTF_USESTDHANDLES
	about.StdInput, about.StdOutput, about.StdErr = files[0], files[1], files[2]
	var made windows.ProcessInformation
	if err := windows.CreateProcess(texts[0], texts[1], nil, nil, true, windows.CREATE_NO_WINDOW|windows.CREATE_UNICODE_ENVIRONMENT|windows.EXTENDED_STARTUPINFO_PRESENT, &environment[0], texts[2], &about.StartupInfo, &made); err != nil {
		windows.CloseHandle(job)
		return nil, err
	}
	windows.CloseHandle(made.Thread)
	return &inJob{job: job, process: made.Process}, nil
}

func thisAccount() (account, error) {
	var token windows.Token
	if err := windows.OpenProcessToken(windows.CurrentProcess(), windows.TOKEN_QUERY|windows.TOKEN_DUPLICATE, &token); err != nil {
		return account{}, err
	}
	defer token.Close()
	environment, err := token.Environ(false)
	if err != nil {
		return account{}, err
	}
	home, err := windows.KnownFolderPath(windows.FOLDERID_Profile, windows.KF_FLAG_DEFAULT)
	if err != nil {
		return account{}, err
	}
	local, err := windows.KnownFolderPath(windows.FOLDERID_LocalAppData, windows.KF_FLAG_DEFAULT)
	return account{home, local, environment}, err
}

// accountSealer seals with the key Windows keeps for this account.
type accountSealer struct{}

func (accountSealer) seal(plain []byte, about string) ([]byte, error) {
	var sealed windows.DataBlob
	if err := windows.CryptProtectData(blob(plain), nil, blob([]byte(about)), 0, nil, windows.CRYPTPROTECT_UI_FORBIDDEN, &sealed); err != nil {
		return nil, err
	}
	return taken(sealed), nil
}

func (accountSealer) unseal(sealed []byte, about string) ([]byte, error) {
	var plain windows.DataBlob
	if err := windows.CryptUnprotectData(blob(sealed), nil, blob([]byte(about)), 0, nil, windows.CRYPTPROTECT_UI_FORBIDDEN, &plain); err != nil {
		return nil, err
	}
	return taken(plain), nil
}

func blob(b []byte) *windows.DataBlob {
	if len(b) == 0 {
		return &windows.DataBlob{}
	}
	return &windows.DataBlob{Size: uint32(len(b)), Data: &b[0]}
}

// taken copies what the system answered and gives its own copy back to it, emptied.
func taken(b windows.DataBlob) []byte {
	theirs := unsafe.Slice(b.Data, b.Size)
	ours := bytes.Clone(theirs)
	clear(theirs)
	windows.LocalFree(windows.Handle(unsafe.Pointer(b.Data)))
	return ours
}
