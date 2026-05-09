## ADDED Requirements

### Requirement: Quick command data model
The system SHALL store quick commands as a JSON array in `quickcommands.json` in the Wave config directory. Each quick command SHALL have: `name` (string, required), `command` (string template, required), `group` (string, optional), `description` (string, optional).

#### Scenario: Valid quick command entry
- **WHEN** the user defines a quick command with name "Check Git Status", command `git status`, group "Git", and description "Show working tree status"
- **THEN** the entry is stored as `{"name": "Check Git Status", "command": "git status", "group": "Git", "description": "Show working tree status"}` in `quickcommands.json`

#### Scenario: Minimal quick command entry
- **WHEN** the user defines a quick command with only name "List Files" and command `ls -la`
- **THEN** the entry is stored as `{"name": "List Files", "command": "ls -la"}` with no group or description fields

### Requirement: Config file registration in Wave Config
The system SHALL register `quickcommands.json` as a config file entry in the Wave Config sidebar, with the name "Quick Commands" and a dedicated visual editor component.

#### Scenario: Config sidebar entry
- **WHEN** the user opens the Wave Config view
- **THEN** the sidebar displays "Quick Commands" as a selectable config file entry

#### Scenario: Visual editor opens on selection
- **WHEN** the user clicks "Quick Commands" in the config sidebar
- **THEN** the visual editor component for quick commands is displayed (not raw JSON)

### Requirement: Visual editor for quick commands
The system SHALL provide a visual editor in the Wave Config view that allows creating, editing, deleting, and reordering quick commands without editing raw JSON.

#### Scenario: Add a new quick command
- **WHEN** the user clicks an "Add Command" button in the visual editor
- **THEN** an inline form appears with fields for name, command template, group (optional), and description (optional), and a "Save" button

#### Scenario: Edit an existing quick command
- **WHEN** the user clicks on an existing quick command entry in the visual editor
- **THEN** the command's fields become editable in an inline form, and changes are saved immediately to the config file

#### Scenario: Delete a quick command
- **WHEN** the user clicks a delete action on a quick command entry
- **THEN** the command is removed from the list and the config file is updated

#### Scenario: Reorder quick commands
- **WHEN** the user drags a quick command entry to a new position in the list
- **THEN** the command order is updated in the config file

#### Scenario: Switch to raw JSON mode
- **WHEN** the user clicks the "Raw JSON" tab in the Quick Commands config view
- **THEN** the raw JSON content of `quickcommands.json` is displayed in the code editor, and the user can edit and save directly

### Requirement: Preset variable system
The system SHALL support the following preset variables in command templates, resolved at execution time: `${cwd}` (current working directory), `${user}` (current system username), `${hostname}` (machine hostname), `${date}` (current date in YYYY-MM-DD), `${time}` (current time in HH:MM:SS), `${branch}` (current git branch name, if available), `${clipboard}` (current clipboard content).

#### Scenario: Single variable interpolation
- **WHEN** a quick command template is `echo ${user}` and the current user is "alice"
- **THEN** the resolved command is `echo alice`

#### Scenario: Multiple variable interpolation
- **WHEN** a quick command template is `scp file.txt ${user}@${hostname}:/tmp/` and user is "alice" and hostname is "server1"
- **THEN** the resolved command is `scp file.txt alice@server1:/tmp/`

#### Scenario: Unresolvable variable
- **WHEN** a quick command template contains `${branch}` but the cwd is not a git repository
- **THEN** the variable is left as the literal string `${branch}` in the resolved command

### Requirement: Variable reference panel in settings
The visual editor SHALL display a reference panel listing all available preset variables with descriptions, visible alongside the command editing form.

#### Scenario: Variable reference visibility
- **WHEN** the user is editing or creating a quick command in the visual editor
- **THEN** a side panel or collapsible section shows a list of all available variables: `${cwd}`, `${user}`, `${hostname}`, `${date}`, `${time}`, `${branch}`, `${clipboard}`, each with a brief description

#### Scenario: Insert variable from reference
- **WHEN** the user clicks on a variable in the reference panel
- **THEN** the variable string (e.g., `${cwd}`) is inserted at the cursor position in the command template input field

### Requirement: Go struct and config persistence
The system SHALL define a Go struct for the quick commands config, persist changes to `quickcommands.json`, and auto-generate TypeScript types via `task generate`.

#### Scenario: Config loaded on startup
- **WHEN** Wave Terminal starts
- **THEN** `quickcommands.json` is loaded and parsed; if the file does not exist, an empty command list is used

#### Scenario: Config changes are persisted immediately
- **WHEN** the user adds, edits, or deletes a quick command via the visual editor
- **THEN** the updated command list is written to `quickcommands.json` immediately (not deferred)
