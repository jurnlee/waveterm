# AGENTS.md — Wave Terminal Project Reference

## Architecture

Electron desktop app: **Go backend** (RPC server) + **React/TypeScript frontend** (renderer). They communicate over `wshrpc` — a WebSocket-based RPC protocol. The same RPC interface works for local and remote (SSH) connections.

```
emain/           → Electron main process (window lifecycle, IPC, preload)
frontend/        → React 19 + Jotai + Tailwind v4 + XTerm.js + Monaco
  app/           → Main application
    view/        → Block view types (term, preview, waveconfig, launcher, waveai...)
    block/       → Block frame, registry, connection UI
    store/       → Jotai atoms, key bindings, RPC client, modals
    modals/      → Stack-based modal system
    element/     → Reusable UI primitives
    aipanel/     → AI chat panel
  types/         → Global type defs (custom.d.ts, gotypes.d.ts — auto-generated)
cmd/             → Go CLI tools (wsh, server)
pkg/             → Go packages
  wshrpc/        → RPC interface (wshrpctypes.go = source of truth)
  wconfig/       → Config system (settingsconfig.go = settings struct)
  waveobj/       → Core data objects & block metadata (wtypemeta.go)
  wstore/        → Database layer
  blockcontroller/ → Shell/block execution
```

## Core Patterns

### Block/View System
Each content type in a block follows the **ViewModel pattern**:
1. Create a class implementing `ViewModel` interface (`custom.d.ts:306`)
2. Register in `BlockRegistry` (`blockregistry.ts`) — `BlockRegistry.set("myview", MyViewModel)`
3. ViewModel holds Jotai atoms as fields, references `viewComponent` for rendering
4. Constructor receives `ViewModelInitType { blockId, nodeModel, tabModel, waveEnv }`

### State Management (Jotai)
- Atoms live on model classes as field initializers; derived atoms built in constructor
- Models use `globalStore.get/set` (never React hooks)
- Singleton pattern: `private constructor` + `static getInstance()`
- Components use `useAtomValue(model.someAtom)` at top level only (React hook rules)
- Writable atoms typed as `PrimitiveAtom<T>` (not just `atom<T>`)

### WaveEnv (Dependency Narrowing)
Views declare only the env dependencies they need via `WaveEnvSubset<T>`:
```ts
type MyEnv = WaveEnvSubset<{
    rpc: { MyCommand: WaveEnv["rpc"]["MyCommand"] };
    atoms: { fullConfigAtom: WaveEnv["atoms"]["fullConfigAtom"] };
}>;
```
Enables mock environments for preview/tests. See `waveenv.ts` / `waveenvimpl.ts`.

### RPC System
1. Define command in `WshRpcInterface` (`pkg/wshrpc/wshrpctypes.go`) — method names end with `Command`
2. Implement in `pkg/wshrpc/wshserver/wshserver.go`
3. Run `task generate` → auto-generates TS client (`wshclientapi.ts`) and types (`gotypes.d.ts`)
4. Frontend calls via `TabRpcClient` or `RpcApi` from `wshrpcutil.ts`

### Config System
Settings cascade: defaults → user `settings.json` → connection config → block metadata.
- Go struct: `pkg/wconfig/settingsconfig.go` (`SettingsType`)
- Block overrides: `pkg/waveobj/wtypemeta.go` (`MetaTSType`, pointer types)
- Defaults: `pkg/wconfig/defaultconfig/settings.json`
- Frontend: `getSettingsKeyAtom("app:key")` (global) or `getOverrideConfigAtom(blockId, "term:key")` (hierarchical)
- Config files managed in Wave Config view via `waveconfig-model.ts` → `makeConfigFiles()`

### Modal System
- `modalsModel.pushModal("DisplayName", props)` / `popModal()` — stack-based
- Register in `modalregistry.tsx` with component's `displayName`
- `modalsrenderer.tsx` renders the stack via portal

### Keyboard Shortcuts
- Register in `globalKeyMap` in `keymodel.ts` (`registerGlobalKeys()`)
- Key format: `"Cmd:f"`, `"Ctrl:Shift:p"`, `"Ctrl:Shift:c{Digit1}"` (chord)
- Add key strings to `allKeys` array → passed to `registerGlobalWebviewKeys()` for Electron

## Conventions

### Go
- String constants for enums (no custom types), `const StatusRunning = "running"`
- Struct init: `Make` not `New`
- Lock pattern: `lock.Lock(); defer lock.Unlock()` in helper functions
- JSON fields: lowercase, no underscores
- Never run `go build` — IDE diagnostics suffice
- Copyright year: 2026

### TypeScript / React
- `@/...` imports across directories, `"./name"` within same directory
- Named exports only (no default exports)
- 4-space indent, lowercase filenames
- `cn()` from `@/util/util` for class merging (twMerge)
- `useAtomValue`/`useAtom` are hooks — must be at component top level, never inline in JSX
- `React.memo()` requires `displayName`
- No `=== undefined`/`!== undefined` — use `== null`/`!= null`
- No `atob()`/`btoa()` — use `base64ToString`/`stringToBase64` from `@/util/util`
- No private class fields
- No cursor-help or cursor-not-allowed
- Early returns over nested if-blocks
- Strict comment rules: only explain WHY, never WHAT. No change-describing comments.

### Styling
- Tailwind v4 preferred; SCSS exists but deprecated for new code
- Accent buttons: `bg-accent/80 text-primary rounded hover:bg-accent transition-colors cursor-pointer`

## Build Commands

```bash
task dev              # Electron dev server with hot reload
task start            # Electron (production build)
task generate         # Regenerate TS types + RPC client from Go structs
task build:backend    # Compile Go backend
task build:preview    # Build standalone component preview
task preview          # Run preview server (no Electron needed) at localhost:7007
task test             # Run tests
```

## Skill Guides

For specific implementation tasks, read the corresponding SKILL.md before proceeding:

| Task | Skill File |
|---|---|
| Add config setting | `.kilocode/skills/add-config/SKILL.md` |
| Add RPC call | `.kilocode/skills/add-rpc/SKILL.md` |
| Add wsh CLI command | `.kilocode/skills/add-wshcmd/SKILL.md` |
| Create context menu | `.kilocode/skills/context-menu/SKILL.md` |
| Create new view type | `.kilocode/skills/create-view/SKILL.md` |
| Add Electron API | `.kilocode/skills/electron-api/SKILL.md` |
| Create WaveEnv narrowing | `.kilocode/skills/waveenv/SKILL.md` |
| Work with WPS events | `.kilocode/skills/wps-events/SKILL.md` |

## Key File Quick Reference

| Purpose | File |
|---|---|
| RPC interface (source of truth) | `pkg/wshrpc/wshrpctypes.go` |
| RPC server implementation | `pkg/wshrpc/wshserver/wshserver.go` |
| Settings Go struct | `pkg/wconfig/settingsconfig.go` |
| Block metadata Go struct | `pkg/waveobj/wtypemeta.go` |
| Settings defaults | `pkg/wconfig/defaultconfig/settings.json` |
| Block/View registry | `frontend/app/block/blockregistry.ts` |
| Global key bindings | `frontend/app/store/keymodel.ts` |
| Global Jotai atoms | `frontend/app/store/global.ts`, `global-atoms.ts` |
| Modal system | `frontend/app/store/modalmodel.ts`, `modals/modalregistry.tsx` |
| Config editor model | `frontend/app/view/waveconfig/waveconfig-model.ts` |
| Electron API type | `frontend/types/custom.d.ts` (ElectronApi) |
| Generated TS types | `frontend/types/gotypes.d.ts` |
| Generated RPC client | `frontend/app/store/wshclientapi.ts` |
