## ADDED Requirements

### Requirement: Keyboard shortcut triggers the palette
The system SHALL open the Quick Command Palette overlay when the user presses `Ctrl+Shift+P` (Windows/Linux) or `Cmd+Shift+P` (macOS). The palette SHALL be a centered overlay on top of the current workspace content.

#### Scenario: Open palette from terminal block
- **WHEN** the user presses the designated keyboard shortcut while a terminal block is focused
- **THEN** the Quick Command Palette overlay appears centered on the workspace, with focus in the search input

#### Scenario: Open palette with no terminal focused
- **WHEN** the user presses the designated keyboard shortcut while no terminal block is focused
- **THEN** the Quick Command Palette overlay appears with a message indicating no terminal is available for command execution

#### Scenario: Dismiss palette with Escape
- **WHEN** the Quick Command Palette is open and the user presses Escape
- **THEN** the palette overlay closes and focus returns to the previously focused element

### Requirement: Palette displays commands grouped by category
The system SHALL display all user-defined quick commands in the palette, grouped by their assigned category/group. Commands without a group SHALL appear under an "Ungrouped" section.

#### Scenario: Commands with multiple groups
- **WHEN** the user has quick commands assigned to groups "Git", "Docker", and some without a group
- **THEN** the palette displays three sections: "Git" (with its commands), "Docker" (with its commands), and "Ungrouped" (with ungrouped commands), each with a group header

#### Scenario: Empty command list
- **WHEN** the user has no quick commands defined
- **THEN** the palette displays an empty state message prompting the user to add commands in Settings

### Requirement: Palette supports search filtering
The system SHALL provide a search input at the top of the palette that filters the displayed quick commands by name (case-insensitive substring match).

#### Scenario: Search filters by command name
- **WHEN** the user types "git" in the palette search input
- **THEN** only quick commands whose name contains "git" (case-insensitive) are displayed, with groups preserved

#### Scenario: Search with no results
- **WHEN** the user types a search term that matches no quick commands
- **THEN** the palette displays a "No matching commands" message

#### Scenario: Clearing search
- **WHEN** the user clears the search input
- **THEN** all quick commands are displayed again

### Requirement: Keyboard navigation in palette
The system SHALL support keyboard navigation within the palette using Arrow Up/Down to move selection, Enter to execute, and Escape to close.

#### Scenario: Navigate with arrow keys
- **WHEN** the palette is open with multiple commands listed
- **THEN** pressing Arrow Down moves the selection to the next command, Arrow Up moves to the previous command, wrapping at boundaries

#### Scenario: Execute selected command
- **WHEN** the user presses Enter while a command is selected in the palette
- **THEN** the palette closes, the command template is resolved (variables interpolated), and the resolved command string is sent to the focused terminal block for execution

#### Scenario: Arrow keys respect groups
- **WHEN** the user navigates with arrow keys across group boundaries
- **THEN** the selection moves sequentially through all visible commands regardless of group headers (group headers are not selectable)

### Requirement: Command execution in terminal
The system SHALL execute the selected quick command by sending the resolved command text to the focused terminal block's input, as if the user typed and pressed Enter.

#### Scenario: Execute command with variables
- **WHEN** the user selects a quick command with template `git checkout ${branch}` and the current branch is `feature/foo`
- **THEN** the text `git checkout feature/foo` is sent to the focused terminal block

#### Scenario: No active terminal block
- **WHEN** the user attempts to execute a quick command but no terminal block is focused
- **THEN** the palette displays an error message indicating no terminal is available

### Requirement: Command preview before execution
The system SHALL display a preview of the resolved command (with variables replaced) in the palette when a command is selected, before the user presses Enter.

#### Scenario: Preview with resolved variables
- **WHEN** the user navigates to a quick command with template `echo ${cwd}` and the current working directory is `/home/user/project`
- **THEN** the palette shows a preview line: `> echo /home/user/project`

#### Scenario: Preview with unresolved variable
- **WHEN** a variable cannot be resolved (e.g., `${branch}` when not in a git repo)
- **THEN** the preview shows the variable as-is: `> git checkout ${branch}`
