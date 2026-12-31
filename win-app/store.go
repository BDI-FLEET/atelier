package main

import (
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"math"
	"os"
	"path/filepath"
	"slices"
	"sync"
)

// secretNames are the ones the program may ask for (connect-store.js SECRETS).
var secretNames = []string{"machine-key", "line-signin", "seal.key"}

// secrets is what is kept for one host: one file holding every value by its name, sealed whole for her account, so nothing
// of it can be put in the place of one value beside the others, nor the file of one host in the place of another's.
type secrets struct {
	file, host string
	sealer     sealer
	turn       sync.Mutex
}

// secretsOf is the store of the host whose folder name is `host`, under her account's folder for what programs keep.
func secretsOf(of account, host string, by sealer) *secrets {
	return &secrets{file: filepath.Join(of.local, "Atelier", "secrets", host), host: host, sealer: by}
}

func (s *secrets) values() (map[string][]byte, error) {
	sealed, err := os.ReadFile(s.file)
	if errors.Is(err, fs.ErrNotExist) {
		return map[string][]byte{}, nil
	}
	if err != nil {
		return nil, err
	}
	kept := map[string][]byte{}
	plain, err := s.sealer.unseal(sealed, s.host)
	if err != nil || json.Unmarshal(plain, &kept) != nil || kept == nil {
		return nil, fmt.Errorf("what Atelier keeps in %s does not open for this Windows account, so it is not used: remove that file, and approve this computer again", s.file)
	}
	return kept, nil
}

func (s *secrets) get(name string) ([]byte, error) {
	s.turn.Lock()
	defer s.turn.Unlock()
	kept, err := s.values()
	return kept[name], err
}

// put keeps value as name, or with none keeps nothing so, every other value as it was. A file left with no value goes.
func (s *secrets) put(name string, value []byte) error {
	s.turn.Lock()
	defer s.turn.Unlock()
	kept, err := s.values()
	if err != nil {
		return err
	}
	if value == nil {
		if _, there := kept[name]; !there {
			return nil
		}
		delete(kept, name)
	} else {
		kept[name] = value
	}
	if len(kept) == 0 {
		return os.Remove(s.file)
	}
	plain, err := json.Marshal(kept)
	if err != nil {
		return err
	}
	sealed, err := s.sealer.seal(plain, s.host)
	if err != nil {
		return err
	}
	return writeWhole(s.file, sealed)
}

// writeWhole writes a file beside its place and then moves it there, so its place never holds half of it.
func writeWhole(file string, b []byte) error {
	folder := filepath.Dir(file)
	if err := os.MkdirAll(folder, 0o700); err != nil {
		return err
	}
	beside, err := os.CreateTemp(folder, ".writing-*")
	if err != nil {
		return err
	}
	defer os.Remove(beside.Name())
	_, err = beside.Write(b)
	if err := errors.Join(err, beside.Sync(), beside.Close()); err != nil {
		return err
	}
	return os.Rename(beside.Name(), file)
}

// answer is what the program is told for one ask of its own (connect-store.js); a nil store is none.
func (s *secrets) answer(ask map[string]any) map[string]any {
	id, isNumber := ask["id"].(float64)
	if !isNumber || id != math.Trunc(id) {
		return map[string]any{}
	}
	said := func(word string, value any) map[string]any { return map[string]any{"id": int64(id), word: value} }
	done := func(err error) map[string]any {
		if err != nil {
			return said("why", err.Error())
		}
		return said("done", true)
	}
	if s == nil {
		return said("none", true)
	}
	name := func(word string) string {
		if name, _ := ask[word].(string); slices.Contains(secretNames, name) {
			return name
		}
		return ""
	}
	if secret := name("get"); secret != "" {
		value, err := s.get(secret)
		switch {
		case err != nil:
			return done(err)
		case value == nil:
			return said("value", nil)
		}
		return said("value", base64.StdEncoding.EncodeToString(value))
	}
	if secret := name("put"); secret != "" {
		text, _ := ask["value"].(string)
		if value, err := base64.StdEncoding.DecodeString(text); err == nil && len(value) > 0 {
			return done(s.put(secret, value))
		}
	}
	if secret := name("forget"); secret != "" {
		return done(s.put(secret, nil))
	}
	for _, word := range []string{"get", "put", "forget"} {
		if _, there := ask[word]; there {
			return said("why", "that is not one of this program's secrets")
		}
	}
	return done(nil)
}
