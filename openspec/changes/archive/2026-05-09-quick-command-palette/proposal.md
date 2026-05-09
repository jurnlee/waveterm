## Why

Wave Terminal users frequently re-run the same commands (e.g., `git status`, `docker ps`, `kubectl get pods`) across terminal sessions. Today they must either retype, use shell history search (Ctrl+R), or keep notes elsewhere. There is no built-in mechanism to define, organize, and instantly invoke named "quick commands" that can include dynamic variables like the current working directory, active git branch, or date/time. This feature would significantly speed up repetitive terminal workflows and reduce context switching.

## What Changes

- **Quick Command Palette overlay**: A new modal/overlay UI triggered by a keyboard shortcut (e.g., `Ctrl+Shift+P` / `Cmd+Shift+P`) from anywhere in the terminal. The palette provides fuzzy-search across user-defined quick commands, displays them grouped by category, and executes the selected command in the focused terminal block.
- **Quick Command data model**: A new configuration entity (`quickcommands.json`) storing an array of quick command definitions, each with a name, optional group/category, command template string, and optional description.
- **Preset variable interpolation**: Command templates support built-in variables (e.g., `${cwd}`, `${branch}`, `${date}`, `${user}`, `${hostname}`, `${clipboard}`) that are resolved at execution time using runtime context from the focused terminal block.
- **Settings management UI**: A new config file entry ("Quick Commands") in the Wave Config view (`waveconfig`) with a visual editor (not just raw JSON) for creating, editing, reordering, grouping, and deleting quick commands, plus a variable reference panel showing available preset variables.
- **Keyboard shortcut registration**: A new global keybinding registered in `keymodel.ts` to toggle the quick command palette.

## Capabilities

### New Capabilities

- `quick-command-palette`: The overlay UI component triggered by keyboard shortcut, providing search, grouping, selection, and command execution in the active terminal block.
- `quick-command-management`: The data model, config storage, preset variable system, and settings UI for managing quick command definitions.

### Modified Capabilities

_(No existing capabilities are modified at the spec level.)_

## Impact

- **Frontend files**: New view/modal component for the palette overlay; new visual component in `waveconfig`; modifications to `keymodel.ts` for shortcut registration; additions to `modalregistry.tsx` or a new overlay system.
- **Backend/Config**: New config file `quickcommands.json` with corresponding Go struct in `pkg/wconfig/`; new RPC commands for resolving preset variables and executing quick commands.
- **Config UI**: `waveconfig-model.ts` updated to include the "Quick Commands" config file entry with a visual editor component.
- **TypeScript types**: Auto-generated via `task generate` after Go struct changes.
- **Documentation**: New config documentation entry in `docs/docs/config.mdx`.
