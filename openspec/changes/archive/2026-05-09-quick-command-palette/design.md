## Context

Wave Terminal is built with a Go backend (RPC server) and a React + Jotai frontend running inside Electron. The existing architecture already supports:

- **Modal system** (`modalsModel`, `modalregistry.tsx`) — stack-based modal rendering via `pushModal/popModal` with a portal renderer.
- **Typeahead modal** (`typeaheadmodal.tsx`) — anchored search overlay with grouped suggestions, keyboard navigation, and backdrop dismissal.
- **Config system** (`waveconfig-model.ts`) — sidebar-driven config file management with JSON editing and optional visual components per config file.
- **Global keybindings** (`keymodel.ts`) — `globalKeyMap` for registering keyboard shortcuts that dispatch globally via `appHandleKeyDown`.
- **RPC layer** (`pkg/wshrpc/wshrpctypes.go`) — well-defined interface for frontend-backend communication, with auto-generated TypeScript bindings.
- **Settings config** (`pkg/wconfig/settingsconfig.go`) — Go structs mapped to JSON config files in `~/.config/waveterm/`.

The quick command feature builds on these existing systems rather than introducing new architectural patterns.

## Goals / Non-Goals

**Goals:**

- Provide an overlay palette UI that appears on a keyboard shortcut, lists user-defined quick commands grouped by category, supports fuzzy search, and executes the selected command in the focused terminal block.
- Store quick command definitions in a dedicated config file (`quickcommands.json`) following the existing config file pattern.
- Support preset variable interpolation (`${cwd}`, `${branch}`, `${date}`, etc.) in command templates, resolved from the focused terminal block's runtime context.
- Provide a visual editor in the Wave Config settings for managing quick commands (CRUD, grouping, reordering) without editing raw JSON.
- Integrate seamlessly with existing keyboard shortcut, modal, config, and RPC systems.

**Non-Goals:**

- Shell alias replacement — this is a convenience layer, not a replacement for `.bashrc`/`.zshrc` aliases.
- Cross-device sync of quick commands.
- Nested variable expressions or scripting logic in command templates (keep it simple: `${variable}` interpolation only).
- Quick commands that run outside of terminal blocks (e.g., in web views or AI panels).

## Decisions

### Decision 1: Overlay approach — new modal component vs. reusing TypeAheadModal

**Choice**: Create a new `QuickCommandPalette` modal component.

**Rationale**: The existing `TypeAheadModal` is tightly coupled to block-level anchoring (positions relative to a specific block's DOM element). The quick command palette should be a workspace-level overlay centered on screen, similar to VS Code's command palette. The `modalsModel` stack-based system already supports centered overlays. Building a dedicated component is cleaner than warping `TypeAheadModal`'s anchor-based positioning.

**Alternative considered**: Extend `TypeAheadModal` with a "centered mode" — rejected because the anchor-based DOM measurement logic would become overly complex for a fullscreen overlay.

### Decision 2: Data storage — dedicated config file vs. settings key

**Choice**: Dedicated `quickcommands.json` config file in the waveterm config directory.

**Rationale**: Quick commands are a complex array of objects (name, group, command template, description). Storing them as a single settings key in `settings.json` would be unwieldy. A dedicated config file follows the pattern of `connections.json`, `widgets.json`, etc., and allows the visual editor in Wave Config to manage it naturally.

**Alternative considered**: Store in `settings.json` as `quickcommands: [...]` — rejected because the array size can grow large and it doesn't fit the flat key-value nature of settings.

### Decision 3: Variable resolution — backend RPC vs. frontend-only

**Choice**: Frontend resolves simple variables (`${cwd}`) from block metadata; backend RPC resolves system variables (`${hostname}`, `${user}`, `${branch}`).

**Rationale**: Some variables like `${cwd}` are already available in block metadata (`meta["cmd:cwd"]`). System-level variables require backend access (environment variables, git commands). This hybrid approach minimizes RPC calls while keeping variable resolution accurate.

### Decision 4: Visual editor — dedicated component vs. JSON-only

**Choice**: Dedicated visual editor component (`QuickCommandsContent`) registered as the `visualComponent` for the Quick Commands config file entry in Wave Config.

**Rationale**: The `waveconfig-model.ts` already supports a `visualComponent` per config file (see `SecretsContent` as an example). This is the most natural integration point. The visual editor provides a card-based list with add/edit/delete/reorder functionality, while users can still switch to "Raw JSON" mode for power users.

### Decision 5: Keyboard shortcut

**Choice**: `Ctrl+Shift+P` (Windows/Linux) and `Cmd+Shift+P` (macOS).

**Rationale**: This is the industry-standard shortcut for command palettes (VS Code, IntelliJ, etc.). It does not conflict with existing Wave Terminal shortcuts. Registered as a new entry in `globalKeyMap` in `keymodel.ts`.

## Risks / Trade-offs

- **[Variable resolution failure]** → If `${branch}` resolution fails (not in a git repo), the raw template string `${branch}` is passed through unchanged. The palette shows a preview of the resolved command before execution so users can catch issues.
- **[Large command lists]** → For users with 100+ quick commands, search performance matters. Use simple `includes()` filtering (same pattern as the existing Launcher widget) rather than full fuzzy search, keeping it fast. Can upgrade to fuzzy matching later.
- **[Config file migration]** → New config file with no existing data. On first launch, the file is empty/absent. The visual editor shows an empty state with a "Add your first quick command" prompt. No migration needed.
- **[Cross-platform variable differences]** → `${user}` resolves differently on Windows vs. Unix. Document this in the variable reference panel within the settings UI.
