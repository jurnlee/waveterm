// Copyright 2026, Command Line Inc.
// SPDX-License-Identifier: Apache-2.0

package wconfig

import (
	"encoding/json"
	"os"
	"path/filepath"

	"github.com/wavetermdev/waveterm/pkg/util/fileutil"
	"github.com/wavetermdev/waveterm/pkg/wavebase"
)

const QuickCommandsFile = "quickcommands.json"

type QuickCommandType struct {
	Name        string `json:"name"`
	Command     string `json:"command"`
	Group       string `json:"group,omitempty"`
	Description string `json:"description,omitempty"`
}

func ReadQuickCommandsFile() ([]QuickCommandType, error) {
	configDirAbsPath := wavebase.GetWaveConfigDir()
	fullPath := filepath.Join(configDirAbsPath, QuickCommandsFile)
	barr, err := os.ReadFile(fullPath)
	if err != nil {
		if os.IsNotExist(err) {
			return nil, nil
		}
		return nil, err
	}
	if len(barr) == 0 {
		return nil, nil
	}
	var commands []QuickCommandType
	err = json.Unmarshal(barr, &commands)
	if err != nil {
		return nil, err
	}
	return commands, nil
}

func WriteQuickCommandsFile(commands []QuickCommandType) error {
	configWriteLock.Lock()
	defer configWriteLock.Unlock()

	if commands == nil {
		commands = []QuickCommandType{}
	}
	barr, err := json.MarshalIndent(commands, "", "  ")
	if err != nil {
		return err
	}
	configDirAbsPath := wavebase.GetWaveConfigDir()
	fullPath := filepath.Join(configDirAbsPath, QuickCommandsFile)
	return fileutil.AtomicWriteFile(fullPath, barr, 0644)
}
