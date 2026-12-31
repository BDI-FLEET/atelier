package main

import (
	"maps"
	"slices"
	"strings"
)

// handedOn names what the program is given of her account's own variables, spelled as the program reads them: what Windows'
// own programs need to start, where her programs and her files are, and who she is. Whatever else the shell was started
// with stays with it: a switch of node's (NODE_OPTIONS and its like) runs code of another's in node.
var handedOn = []string{
	"SystemRoot", "windir", "SystemDrive", "ProgramData", "ComSpec", "PATHEXT", "PATH",
	"ProgramFiles", "ProgramFiles(x86)", "ProgramW6432",
	"APPDATA", "LOCALAPPDATA", "TEMP", "TMP", "USERNAME", "USERDOMAIN",
}

// programEnvironment is what the program is started with: handedOn of her account's variables, her home as the system's
// record of her account names it, and the two words an app says of itself (limits.js APP_SHELL_VARIABLE, APP_WELCOME_VARIABLE).
func programEnvironment(of account, version string) []string {
	given := map[string]string{}
	for _, entry := range of.environment {
		name, value, _ := strings.Cut(entry, "=")
		if at := slices.IndexFunc(handedOn, func(known string) bool { return strings.EqualFold(known, name) }); at >= 0 {
			given[handedOn[at]] = value
		}
	}
	given["HOME"], given["USERPROFILE"] = of.home, of.home
	given["ATELIER_APP_SHELL"], given["ATELIER_APP_WELCOME"] = version, "1"
	names := slices.SortedFunc(maps.Keys(given), func(a, b string) int { return strings.Compare(strings.ToUpper(a), strings.ToUpper(b)) })
	entries := make([]string, len(names))
	for i, name := range names {
		entries[i] = name + "=" + given[name]
	}
	return entries
}
