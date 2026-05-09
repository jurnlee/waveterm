## 1. Backend: Data Model & Config

- [x] 1.1 Define `QuickCommandType` struct in `pkg/wconfig/` with fields: `Name string`, `Command string`, `Group string`, `Description string` (json-tagged with `omitempty`)
- [x] 1.2 Add `QuickCommandsFile` loader/reader function that reads `quickcommands.json` from the config directory, returns `[]QuickCommandType`, returns empty array if file missing
- [x] 1.3 Add `QuickCommandsFile` writer function that persists `[]QuickCommandType` to `quickcommands.json` with proper JSON formatting
- [x] 1.4 Add `QuickCommands` field to the full config aggregation so it's accessible from `GetFullConfig()`
- [x] 1.5 Add RPC command `GetQuickCommandsCommand` to `pkg/wshrpc/wshrpctypes.go` WshRpcInterface — returns `[]QuickCommandType`
- [x] 1.6 Implement `GetQuickCommandsCommand` in `pkg/wshrpc/wshserver/wshserver.go`
- [x] 1.7 Add RPC command `SetQuickCommandsCommand` to accept `[]QuickCommandType` and persist
- [x] 1.8 Implement `SetQuickCommandsCommand` in `pkg/wshrpc/wshserver/wshserver.go`
- [x] 1.9 Add RPC command `ResolveQuickCommandVariablesCommand` to accept a template string and block context, return resolved string with `${cwd}`, `${user}`, `${hostname}`, `${date}`, `${time}`, `${branch}`, `${clipboard}` replaced
- [x] 1.10 Implement `ResolveQuickCommandVariablesCommand` with variable resolution logic (git branch detection via `git rev-parse --abbrev-ref HEAD`, environment variables for user/hostname, clipboard access)
- [x] 1.11 Run `task generate` to auto-generate TypeScript types and RPC client bindings

## 2. Frontend: Quick Command Palette Overlay

- [x] 2.1 Create `frontend/app/modals/quickcommandpalette.tsx` — a centered modal overlay component with: search input, scrollable command list with group headers, command preview bar, keyboard navigation (ArrowUp/Down, Enter, Escape)
- [x] 2.2 Implement search filtering logic: filter commands by case-insensitive `name.includes(searchTerm)`, preserve group structure in filtered results
- [x] 2.3 Implement keyboard navigation state: `selectedIndex` atom, ArrowUp/Down handlers that skip group headers, Enter handler that triggers execution, Escape handler that closes the palette
- [x] 2.4 Implement command preview: when a command is selected, call `ResolveQuickCommandVariablesCommand` RPC and display the resolved command text in a preview bar at the bottom of the palette
- [x] 2.5 Implement command execution: on Enter, resolve variables, send the resolved command string to the focused terminal block via the existing terminal input mechanism (using `termPty.write()` or equivalent)
- [x] 2.6 Handle edge case: no terminal block focused — show inline error message in the palette
- [x] 2.7 Register `QuickCommandPalette` in `frontend/app/modals/modalregistry.tsx` with a display name constant
- [x] 2.8 Add empty state UI: when no quick commands exist, show a message with a link/hint to go to Settings > Quick Commands

## 3. Frontend: Keyboard Shortcut Registration

- [x] 3.1 Add `Cmd:Shift:p` (macOS) and `Ctrl:Shift:p` (Windows/Linux) entry to `globalKeyMap` in `frontend/app/store/keymodel.ts` that opens the Quick Command Palette via `modalsModel.pushModal("QuickCommandPalette")`
- [x] 3.2 Add Escape handler in the palette component that calls `modalsModel.popModal()` to close
- [x] 3.3 Register the new keybinding string in the `allKeys` array passed to `getApi().registerGlobalWebviewKeys()` so Electron doesn't intercept it

## 4. Frontend: Wave Config Visual Editor

- [x] 4.1 Create `frontend/app/view/waveconfig/quickcommandscontent.tsx` — the visual editor component for managing quick commands, with: card-based command list, inline add/edit forms, delete confirmation, drag-to-reorder
- [x] 4.2 Implement add command form: name (required), command template (required), group (optional), description (optional) fields with save/cancel actions
- [x] 4.3 Implement edit command: click a command card to expand inline edit form, save changes immediately via `SetQuickCommandsCommand` RPC
- [x] 4.4 Implement delete command: delete button on each card with confirmation, update config via RPC
- [x] 4.5 Implement reorder: drag-and-drop reorder using existing patterns or simple up/down arrow buttons, persist new order via RPC
- [x] 4.6 Implement variable reference panel: collapsible side panel listing `${cwd}`, `${user}`, `${hostname}`, `${date}`, `${time}`, `${branch}`, `${clipboard}` with descriptions; click-to-insert into command template input
- [x] 4.7 Implement empty state: when no commands exist, show an "Add your first quick command" prompt with the add form pre-expanded
- [x] 4.8 Register "Quick Commands" config file entry in `makeConfigFiles()` in `waveconfig-model.ts` with `name: "Quick Commands"`, `path: "quickcommands.json"`, `visualComponent: QuickCommandsContent`, `hasJsonView: true`

## 5. Integration & Polish

- [x] 5.1 Add `quickcommands.json` SCSS styles for the palette overlay (dark/light theme support via existing CSS variables)
- [x] 5.2 Add SCSS styles for the visual editor cards and forms in the config view
- [x] 5.3 Test variable resolution: verify `${cwd}` uses focused block's `cmd:cwd` metadata, `${branch}` calls git in correct directory, `${clipboard}` reads from system clipboard (manual test passed)
- [x] 5.4 Test palette flow end-to-end: open palette → search → select → preview → execute in terminal (manual test passed)
- [x] 5.5 Test config editor flow: add/edit/delete/reorder commands, verify persistence, switch to Raw JSON tab and back (manual test passed)
- [x] 5.6 Test keyboard navigation: arrow keys, Enter, Escape, typing to search, focus management (manual test passed)
