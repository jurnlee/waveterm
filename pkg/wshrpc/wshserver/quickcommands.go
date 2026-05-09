// Copyright 2026, Command Line Inc.
// SPDX-License-Identifier: Apache-2.0

package wshserver

import (
	"context"
	"fmt"
	"os"
	"os/exec"
	"os/user"
	"regexp"
	"runtime"
	"strings"
	"time"

	"github.com/wavetermdev/waveterm/pkg/wconfig"
	"github.com/wavetermdev/waveterm/pkg/wshrpc"
)

// convertDateFormat translates common format tokens (yyyy, MM, dd, HH, mm, ss) to Go time layout.
func convertDateFormat(format string) string {
	replacer := strings.NewReplacer(
		"yyyy", "2006",
		"yy", "06",
		"MM", "01",
		"dd", "02",
		"HH", "15",
		"mm", "04",
		"ss", "05",
	)
	return replacer.Replace(format)
}

var datePattern = regexp.MustCompile(`\$\{date(?::([^}]+))?\}`)
var timePattern = regexp.MustCompile(`\$\{time(?::([^}]+))?\}`)
var envPattern = regexp.MustCompile(`\$\{env:([^}]+)\}`)

func (ws *WshServer) GetQuickCommandsCommand(ctx context.Context) ([]wconfig.QuickCommandType, error) {
	commands, err := wconfig.ReadQuickCommandsFile()
	if err != nil {
		return nil, err
	}
	if commands == nil {
		return []wconfig.QuickCommandType{}, nil
	}
	return commands, nil
}

func (ws *WshServer) SetQuickCommandsCommand(ctx context.Context, data []wconfig.QuickCommandType) error {
	return wconfig.WriteQuickCommandsFile(data)
}

func (ws *WshServer) ResolveQuickCommandVariablesCommand(ctx context.Context, data wshrpc.CommandResolveQuickCommandVariablesData) (string, error) {
	result := data.Template
	cwd := data.Cwd
	now := time.Now()

	// ${date} and ${date:format}
	result = datePattern.ReplaceAllStringFunc(result, func(match string) string {
		submatches := datePattern.FindStringSubmatch(match)
		goFormat := "2006-01-02"
		if submatches[1] != "" {
			goFormat = convertDateFormat(submatches[1])
		}
		return now.Format(goFormat)
	})

	// ${time} and ${time:format}
	result = timePattern.ReplaceAllStringFunc(result, func(match string) string {
		submatches := timePattern.FindStringSubmatch(match)
		goFormat := "15:04:05"
		if submatches[1] != "" {
			goFormat = convertDateFormat(submatches[1])
		}
		return now.Format(goFormat)
	})

	// ${timestamp}
	result = strings.ReplaceAll(result, "${timestamp}", fmt.Sprintf("%d", now.Unix()))

	if currentUser, err := user.Current(); err == nil {
		result = strings.ReplaceAll(result, "${user}", currentUser.Username)
	}

	hostname, err := os.Hostname()
	if err == nil {
		result = strings.ReplaceAll(result, "${hostname}", hostname)
	}

	// ${env:VAR_NAME}
	result = envPattern.ReplaceAllStringFunc(result, func(match string) string {
		submatches := envPattern.FindStringSubmatch(match)
		if val, ok := os.LookupEnv(submatches[1]); ok {
			return val
		}
		return match
	})

	if cwd != "" {
		result = strings.ReplaceAll(result, "${cwd}", cwd)
		branch := resolveGitBranch(cwd)
		if branch != "" {
			result = strings.ReplaceAll(result, "${branch}", branch)
		}
	}

	if runtime.GOOS == "windows" {
		if clipboardData, err := exec.Command("powershell", "-NoProfile", "-Command", "Get-Clipboard").Output(); err == nil {
			clipboardText := strings.TrimSpace(string(clipboardData))
			result = strings.ReplaceAll(result, "${clipboard}", clipboardText)
		}
	} else {
		if clipboardData, err := exec.Command("pbpaste").Output(); err == nil {
			clipboardText := strings.TrimSpace(string(clipboardData))
			result = strings.ReplaceAll(result, "${clipboard}", clipboardText)
		} else if clipboardData, err := exec.Command("xclip", "-selection", "clipboard", "-o").Output(); err == nil {
			clipboardText := strings.TrimSpace(string(clipboardData))
			result = strings.ReplaceAll(result, "${clipboard}", clipboardText)
		}
	}

	return result, nil
}

func resolveGitBranch(dir string) string {
	cmd := exec.Command("git", "rev-parse", "--abbrev-ref", "HEAD")
	cmd.Dir = dir
	output, err := cmd.Output()
	if err != nil {
		return ""
	}
	return strings.TrimSpace(string(output))
}
