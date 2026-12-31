//go:build !windows

package main

import (
	"os"
	"path/filepath"
	"testing"
)

// forTheProgram is whom the real program is started for in a test: here in a fixture of its own (connect-home.js), so it
// reads nothing of the person's who runs the test.
func forTheProgram(t *testing.T, home string) (account, sealer, []string) {
	return account{home: home, local: t.TempDir(), environment: []string{"PATH=" + os.Getenv("PATH")}}, openly{},
		[]string{"ATELIER_FIXTURE_HOME=" + home, "XDG_CONFIG_HOME=" + filepath.Join(home, ".config"), "TMPDIR=" + os.TempDir()}
}
