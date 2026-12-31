package main

import (
	"net/url"
	"regexp"
	"strconv"
	"strings"
)

const oneNumber = `(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])`

var (
	printable   = regexp.MustCompile(`^[\x21-\x7e]+$`)
	plainHost   = regexp.MustCompile(`^[a-z0-9-]+(\.[a-z0-9-]+)*$`)
	numberLabel = regexp.MustCompile(`^([0-9]+|0x[0-9a-f]*)$`)
	fourNumbers = regexp.MustCompile(`^(` + oneNumber + `\.){3}` + oneNumber + `$`)
)

// hostFolder is a host's own folder name, as connect-program.js programsHost gives it, "" for an address that has none
// (mac-app/host-folders.json).
func hostFolder(host string) string {
	if !printable.MatchString(host) || strings.Contains(host, "%") {
		return ""
	}
	u, err := url.Parse(host)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") {
		return ""
	}
	name := strings.ToLower(u.Hostname())
	last := name[strings.LastIndex(name, ".")+1:]
	if !plainHost.MatchString(name) || (numberLabel.MatchString(last) && !fourNumbers.MatchString(name)) {
		return ""
	}
	if u.Port() == "" {
		return name
	}
	port, err := strconv.ParseUint(u.Port(), 10, 16)
	if err != nil {
		return ""
	}
	if (u.Scheme == "http" && port == 80) || (u.Scheme == "https" && port == 443) {
		return name
	}
	return name + "-" + strconv.FormatUint(port, 10)
}
