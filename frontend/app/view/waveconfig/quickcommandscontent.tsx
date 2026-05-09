// Copyright 2026, Command Line Inc.
// SPDX-License-Identifier: Apache-2.0

import { RpcApi } from "@/app/store/wshclientapi";
import { TabRpcClient } from "@/app/store/wshrpcutil";
import type { WaveConfigViewModel } from "@/app/view/waveconfig/waveconfig-model";
import { cn } from "@/util/util";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";

const VARIABLES = [
    { name: "${cwd}", description: "Current working directory" },
    { name: "${user}", description: "Current system username" },
    { name: "${hostname}", description: "Machine hostname" },
    { name: "${date}", description: "Current date (default: yyyy-MM-dd)" },
    { name: "${date:format}", description: "Date with custom format, e.g. ${date:yyyyMMdd}" },
    { name: "${time}", description: "Current time (default: HH:mm:ss)" },
    { name: "${time:format}", description: "Time with custom format, e.g. ${time:HHmmss}" },
    { name: "${timestamp}", description: "Unix timestamp (seconds)" },
    { name: "${branch}", description: "Current git branch name" },
    { name: "${clipboard}", description: "System clipboard content" },
    { name: "${env:VAR}", description: "Environment variable, e.g. ${env:HOME}" },
];

interface QuickCommandsContentProps {
    model: WaveConfigViewModel;
}

interface GroupInputProps {
    value: string;
    onChange: (value: string) => void;
    onKeyDown: (e: React.KeyboardEvent) => void;
    existingGroups: string[];
    disabled?: boolean;
}

const GroupInput = memo(({ value, onChange, onKeyDown, existingGroups, disabled }: GroupInputProps) => {
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [activeIndex, setActiveIndex] = useState(-1);
    const containerRef = useRef<HTMLDivElement>(null);

    const filteredGroups = useMemo(() => {
        if (!value) return existingGroups;
        const lower = value.toLowerCase();
        return existingGroups.filter((g) => g.toLowerCase().includes(lower) && g.toLowerCase() !== lower);
    }, [value, existingGroups]);

    const handleSelect = useCallback(
        (group: string) => {
            onChange(group);
            setShowSuggestions(false);
            setActiveIndex(-1);
        },
        [onChange]
    );

    const handleKeyDown = useCallback(
        (e: React.KeyboardEvent) => {
            if (!showSuggestions || filteredGroups.length === 0) {
                onKeyDown(e);
                return;
            }
            if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((i) => Math.min(i + 1, filteredGroups.length - 1));
            } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((i) => Math.max(i - 1, 0));
            } else if (e.key === "Enter" && activeIndex >= 0) {
                e.preventDefault();
                handleSelect(filteredGroups[activeIndex]);
            } else if (e.key === "Escape") {
                setShowSuggestions(false);
                setActiveIndex(-1);
            } else {
                onKeyDown(e);
            }
        },
        [showSuggestions, filteredGroups, activeIndex, handleSelect, onKeyDown]
    );

    return (
        <div ref={containerRef} className="relative">
            <input
                type="text"
                className="px-3 py-2 bg-zinc-800 border border-zinc-600 rounded focus:outline-none focus:border-accent-500 w-full"
                value={value}
                onChange={(e) => {
                    onChange(e.target.value);
                    setShowSuggestions(true);
                    setActiveIndex(-1);
                }}
                onFocus={() => setShowSuggestions(true)}
                onKeyDown={handleKeyDown}
                placeholder="Optional group name"
                disabled={disabled}
            />
            {showSuggestions && filteredGroups.length > 0 && (
                <div className="absolute z-10 left-0 right-0 top-full mt-1 bg-zinc-800 border border-zinc-600 rounded shadow-lg max-h-32 overflow-y-auto">
                    {filteredGroups.map((group, i) => (
                        <button
                            key={group}
                            className={cn(
                                "w-full text-left px-3 py-1.5 text-sm cursor-pointer transition-colors",
                                i === activeIndex ? "bg-accent-600 text-white" : "text-zinc-300 hover:bg-zinc-700"
                            )}
                            onMouseDown={(e) => {
                                e.preventDefault();
                                handleSelect(group);
                            }}
                            onMouseEnter={() => setActiveIndex(i)}
                        >
                            {group}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
});
GroupInput.displayName = "GroupInput";

const VariableReferencePanel = memo(() => {
    const [expanded, setExpanded] = useState(false);

    return (
        <div className="border-t border-zinc-700">
            <button
                className="flex items-center gap-2 w-full p-3 text-sm text-zinc-400 hover:text-zinc-300 hover:bg-zinc-800/50 transition-colors"
                onClick={() => setExpanded(!expanded)}
            >
                <i className={cn("fa-sharp fa-solid fa-chevron-right text-xs transition-transform", expanded && "rotate-90")} />
                <span className="font-medium">Variable Reference</span>
            </button>
            {expanded && (
                <div className="px-4 pb-3 flex flex-col gap-1">
                    {VARIABLES.map((v) => (
                        <div key={v.name} className="flex items-center gap-3 py-1">
                            <code className="font-mono text-xs text-accent-400 min-w-[120px]">{v.name}</code>
                            <span className="text-xs text-zinc-500">{v.description}</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
});
VariableReferencePanel.displayName = "VariableReferencePanel";

interface CommandCardProps {
    command: QuickCommandType;
    index: number;
    total: number;
    isEditing: boolean;
    isSaving: boolean;
    existingGroups: string[];
    onEdit: () => void;
    onCancel: () => void;
    onSave: (updated: QuickCommandType) => void;
    onDelete: () => void;
    onMoveUp: () => void;
    onMoveDown: () => void;
}

const CommandCard = memo(
    ({ command, index, total, isEditing, isSaving, existingGroups, onEdit, onCancel, onSave, onDelete, onMoveUp, onMoveDown }: CommandCardProps) => {
        const [editName, setEditName] = useState(command.name);
        const [editCommand, setEditCommand] = useState(command.command);
        const [editGroup, setEditGroup] = useState(command.group ?? "");
        const [editDescription, setEditDescription] = useState(command.description ?? "");
        const [confirmDelete, setConfirmDelete] = useState(false);
        const nameRef = useRef<HTMLInputElement>(null);

        useEffect(() => {
            if (isEditing && nameRef.current) {
                nameRef.current.focus();
            }
        }, [isEditing]);

        // Sync local state when command prop changes externally
        useEffect(() => {
            setEditName(command.name);
            setEditCommand(command.command);
            setEditGroup(command.group ?? "");
            setEditDescription(command.description ?? "");
        }, [command.name, command.command, command.group, command.description]);

        const handleSave = useCallback(() => {
            onSave({
                name: editName.trim(),
                command: editCommand.trim(),
                group: editGroup.trim() || undefined,
                description: editDescription.trim() || undefined,
            });
        }, [editName, editCommand, editGroup, editDescription, onSave]);

        const handleKeyDown = useCallback(
            (e: React.KeyboardEvent) => {
                if (e.key === "Escape") {
                    onCancel();
                }
                if (e.key === "Enter" && e.metaKey) {
                    handleSave();
                }
            },
            [onCancel, handleSave]
        );

        if (isEditing) {
            return (
                <div className="flex flex-col gap-3 p-4 bg-zinc-800/50 border border-accent-500/30 rounded-lg">
                    <div className="flex flex-col gap-2">
                        <label className="text-sm font-medium text-zinc-300">Name</label>
                        <input
                            ref={nameRef}
                            type="text"
                            className="px-3 py-2 bg-zinc-800 border border-zinc-600 rounded focus:outline-none focus:border-accent-500"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder="Command name"
                            disabled={isSaving}
                        />
                    </div>
                    <div className="flex flex-col gap-2">
                        <label className="text-sm font-medium text-zinc-300">Command</label>
                        <input
                            type="text"
                            className="px-3 py-2 bg-zinc-800 border border-zinc-600 rounded focus:outline-none focus:border-accent-500 font-mono text-sm"
                            value={editCommand}
                            onChange={(e) => setEditCommand(e.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder="Command to run (e.g. git status)"
                            disabled={isSaving}
                        />
                    </div>
                    <div className="flex flex-col gap-2">
                        <label className="text-sm font-medium text-zinc-300">Group</label>
                        <GroupInput
                            value={editGroup}
                            onChange={setEditGroup}
                            onKeyDown={handleKeyDown}
                            existingGroups={existingGroups}
                            disabled={isSaving}
                        />
                    </div>
                    <div className="flex flex-col gap-2">
                        <label className="text-sm font-medium text-zinc-300">Description</label>
                        <input
                            type="text"
                            className="px-3 py-2 bg-zinc-800 border border-zinc-600 rounded focus:outline-none focus:border-accent-500"
                            value={editDescription}
                            onChange={(e) => setEditDescription(e.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder="Optional description"
                            disabled={isSaving}
                        />
                    </div>
                    <div className="flex gap-2 justify-end">
                        <button
                            className="px-4 py-2 bg-zinc-700 hover:bg-zinc-600 rounded cursor-pointer disabled:opacity-50"
                            onClick={onCancel}
                            disabled={isSaving}
                        >
                            Cancel
                        </button>
                        <button
                            className="px-4 py-2 bg-accent-600 hover:bg-accent-500 rounded cursor-pointer disabled:opacity-50 flex items-center gap-2"
                            onClick={handleSave}
                            disabled={isSaving || editName.trim() === "" || editCommand.trim() === ""}
                        >
                            {isSaving ? (
                                <>
                                    <i className="fa-sharp fa-solid fa-spinner fa-spin" />
                                    Saving...
                                </>
                            ) : (
                                "Save"
                            )}
                        </button>
                    </div>
                </div>
            );
        }

        return (
            <div
                className="flex items-start gap-3 p-4 hover:bg-zinc-700/50 cursor-pointer transition-colors rounded-lg"
                onClick={onEdit}
            >
                <div className="flex flex-col gap-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                        <span className="font-medium truncate">{command.name}</span>
                        {command.group && (
                            <span className="text-xs px-2 py-0.5 bg-zinc-700 rounded text-zinc-400 shrink-0">
                                {command.group}
                            </span>
                        )}
                    </div>
                    <code className="font-mono text-sm text-accent-400 truncate">{command.command}</code>
                    {command.description && (
                        <span className="text-sm text-zinc-500 truncate">{command.description}</span>
                    )}
                </div>
                <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                        className="p-1.5 text-zinc-500 hover:text-zinc-300 hover:bg-zinc-600 rounded disabled:opacity-30"
                        onClick={onMoveUp}
                        disabled={index === 0}
                        title="Move up"
                    >
                        <i className="fa-sharp fa-solid fa-chevron-up text-xs" />
                    </button>
                    <button
                        className="p-1.5 text-zinc-500 hover:text-zinc-300 hover:bg-zinc-600 rounded disabled:opacity-30"
                        onClick={onMoveDown}
                        disabled={index === total - 1}
                        title="Move down"
                    >
                        <i className="fa-sharp fa-solid fa-chevron-down text-xs" />
                    </button>
                    {confirmDelete ? (
                        <div className="flex items-center gap-1">
                            <button
                                className="px-2 py-1 text-xs bg-red-600 hover:bg-red-500 rounded"
                                onClick={onDelete}
                            >
                                Confirm
                            </button>
                            <button
                                className="px-2 py-1 text-xs bg-zinc-700 hover:bg-zinc-600 rounded"
                                onClick={() => setConfirmDelete(false)}
                            >
                                Cancel
                            </button>
                        </div>
                    ) : (
                        <button
                            className="p-1.5 text-zinc-500 hover:text-red-400 hover:bg-zinc-600 rounded"
                            onClick={() => setConfirmDelete(true)}
                            title="Delete command"
                        >
                            <i className="fa-sharp fa-solid fa-trash text-xs" />
                        </button>
                    )}
                </div>
            </div>
        );
    }
);
CommandCard.displayName = "CommandCard";

interface AddCommandFormProps {
    isSaving: boolean;
    existingGroups: string[];
    onSubmit: (cmd: QuickCommandType) => void;
    onCancel: () => void;
}

const AddCommandForm = memo(({ isSaving, existingGroups, onSubmit, onCancel }: AddCommandFormProps) => {
    const [name, setName] = useState("");
    const [command, setCommand] = useState("");
    const [group, setGroup] = useState("");
    const [description, setDescription] = useState("");
    const nameRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        nameRef.current?.focus();
    }, []);

    const handleSubmit = useCallback(() => {
        onSubmit({
            name: name.trim(),
            command: command.trim(),
            group: group.trim() || undefined,
            description: description.trim() || undefined,
        });
    }, [name, command, group, description, onSubmit]);

    const handleKeyDown = useCallback(
        (e: React.KeyboardEvent) => {
            if (e.key === "Escape") {
                onCancel();
            }
            if (e.key === "Enter" && e.metaKey) {
                handleSubmit();
            }
        },
        [onCancel, handleSubmit]
    );

    return (
        <div className="flex flex-col gap-3 p-4 bg-zinc-800/50 border border-accent-500/30 rounded-lg">
            <h3 className="text-sm font-semibold text-zinc-300">Add Command</h3>
            <div className="flex flex-col gap-2">
                <label className="text-xs font-medium text-zinc-400">Name</label>
                <input
                    ref={nameRef}
                    type="text"
                    className="px-3 py-2 bg-zinc-800 border border-zinc-600 rounded focus:outline-none focus:border-accent-500"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Command name"
                    disabled={isSaving}
                />
            </div>
            <div className="flex flex-col gap-2">
                <label className="text-xs font-medium text-zinc-400">Command</label>
                <input
                    type="text"
                    className="px-3 py-2 bg-zinc-800 border border-zinc-600 rounded focus:outline-none focus:border-accent-500 font-mono text-sm"
                    value={command}
                    onChange={(e) => setCommand(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Command to run (e.g. git status)"
                    disabled={isSaving}
                />
            </div>
            <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-2">
                    <label className="text-xs font-medium text-zinc-400">Group</label>
                    <GroupInput
                        value={group}
                        onChange={setGroup}
                        onKeyDown={handleKeyDown}
                        existingGroups={existingGroups}
                        disabled={isSaving}
                    />
                </div>
                <div className="flex flex-col gap-2">
                    <label className="text-xs font-medium text-zinc-400">Description</label>
                    <input
                        type="text"
                        className="px-3 py-2 bg-zinc-800 border border-zinc-600 rounded focus:outline-none focus:border-accent-500"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="Optional"
                        disabled={isSaving}
                    />
                </div>
            </div>
            <div className="flex gap-2 justify-end">
                <button
                    className="px-4 py-2 bg-zinc-700 hover:bg-zinc-600 rounded cursor-pointer disabled:opacity-50"
                    onClick={onCancel}
                    disabled={isSaving}
                >
                    Cancel
                </button>
                <button
                    className="px-4 py-2 bg-accent-600 hover:bg-accent-500 rounded cursor-pointer disabled:opacity-50 flex items-center gap-2"
                    onClick={handleSubmit}
                    disabled={isSaving || name.trim() === "" || command.trim() === ""}
                >
                    {isSaving ? (
                        <>
                            <i className="fa-sharp fa-solid fa-spinner fa-spin" />
                            Adding...
                        </>
                    ) : (
                        <>
                            <i className="fa-sharp fa-solid fa-plus" />
                            Add Command
                        </>
                    )}
                </button>
            </div>
        </div>
    );
});
AddCommandForm.displayName = "AddCommandForm";

const EmptyState = memo(({ onAdd }: { onAdd: () => void }) => {
    return (
        <div className="flex flex-col items-center justify-center gap-4 py-12 h-full bg-zinc-800/50 rounded-lg">
            <i className="fa-sharp fa-solid fa-bolt text-4xl text-zinc-600" />
            <h3 className="text-lg font-semibold text-zinc-400">No Quick Commands</h3>
            <p className="text-zinc-500">Add your first quick command to get started</p>
            <button
                className="flex items-center gap-2 px-4 py-2 bg-accent-600 hover:bg-accent-500 rounded cursor-pointer transition-colors"
                onClick={onAdd}
            >
                <i className="fa-sharp fa-solid fa-plus" />
                <span className="font-medium">Add Command</span>
            </button>
        </div>
    );
});
EmptyState.displayName = "EmptyState";

export const QuickCommandsContent = memo(({ model }: QuickCommandsContentProps) => {
    const [commands, setCommands] = useState<QuickCommandType[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [isAdding, setIsAdding] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const loadCommands = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            const result = await RpcApi.GetQuickCommandsCommand(TabRpcClient);
            setCommands(result ?? []);
        } catch (err) {
            setError(`Failed to load quick commands: ${err instanceof Error ? err.message : String(err)}`);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        loadCommands();
    }, [loadCommands]);

    const saveCommands = useCallback(async (updated: QuickCommandType[]) => {
        setIsSaving(true);
        setError(null);
        try {
            await RpcApi.SetQuickCommandsCommand(TabRpcClient, updated);
            setCommands(updated);
        } catch (err) {
            setError(`Failed to save: ${err instanceof Error ? err.message : String(err)}`);
            throw err;
        } finally {
            setIsSaving(false);
        }
    }, []);

    const handleAdd = useCallback(
        async (cmd: QuickCommandType) => {
            try {
                await saveCommands([...commands, cmd]);
                setIsAdding(false);
            } catch {
                // saveCommands sets error state
            }
        },
        [commands, saveCommands]
    );

    const handleSave = useCallback(
        async (index: number, updated: QuickCommandType) => {
            const newCommands = [...commands];
            newCommands[index] = updated;
            try {
                await saveCommands(newCommands);
                setEditingIndex(null);
            } catch {
                // saveCommands sets error state
            }
        },
        [commands, saveCommands]
    );

    const handleDelete = useCallback(
        async (index: number) => {
            const newCommands = commands.filter((_, i) => i !== index);
            try {
                await saveCommands(newCommands);
            } catch {
                // saveCommands sets error state
            }
        },
        [commands, saveCommands]
    );

    const handleMoveUp = useCallback(
        async (index: number) => {
            if (index === 0) return;
            const newCommands = [...commands];
            [newCommands[index - 1], newCommands[index]] = [newCommands[index], newCommands[index - 1]];
            try {
                await saveCommands(newCommands);
            } catch {
                // saveCommands sets error state
            }
        },
        [commands, saveCommands]
    );

    const handleMoveDown = useCallback(
        async (index: number) => {
            if (index >= commands.length - 1) return;
            const newCommands = [...commands];
            [newCommands[index], newCommands[index + 1]] = [newCommands[index + 1], newCommands[index]];
            try {
                await saveCommands(newCommands);
            } catch {
                // saveCommands sets error state
            }
        },
        [commands, saveCommands]
    );

    const groupedCommands = useMemo(() => {
        const groups = new Map<string, { cmd: QuickCommandType; index: number }[]>();
        const ungrouped: { cmd: QuickCommandType; index: number }[] = [];

        commands.forEach((cmd, index) => {
            const entry = { cmd, index };
            if (cmd.group != null && cmd.group !== "") {
                const list = groups.get(cmd.group) ?? [];
                list.push(entry);
                groups.set(cmd.group, list);
            } else {
                ungrouped.push(entry);
            }
        });

        return { groups, ungrouped };
    }, [commands]);

    const existingGroups = useMemo(() => [...groupedCommands.groups.keys()].sort(), [groupedCommands]);

    if (isLoading) {
        return (
            <div className="flex flex-col items-center justify-center gap-3 py-12">
                <i className="fa-sharp fa-solid fa-spinner fa-spin text-2xl text-zinc-400" />
                <span className="text-zinc-400">Loading quick commands...</span>
            </div>
        );
    }

    if (commands.length === 0 && !isAdding) {
        return (
            <div className="w-full h-full flex flex-col">
                {error && (
                    <div className="p-4">
                        <div className="flex items-center gap-2 p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg">
                            <i className="fa-sharp fa-solid fa-circle-exclamation" />
                            <span>{error}</span>
                        </div>
                    </div>
                )}
                <div className="flex-1">
                    <EmptyState onAdd={() => setIsAdding(true)} />
                </div>
                <VariableReferencePanel />
            </div>
        );
    }

    const renderCommandCard = (entry: { cmd: QuickCommandType; index: number }) => (
        <CommandCard
            key={entry.index}
            command={entry.cmd}
            index={entry.index}
            total={commands.length}
            isEditing={editingIndex === entry.index}
            isSaving={isSaving}
            existingGroups={existingGroups}
            onEdit={() => setEditingIndex(entry.index)}
            onCancel={() => setEditingIndex(null)}
            onSave={(updated) => handleSave(entry.index, updated)}
            onDelete={() => handleDelete(entry.index)}
            onMoveUp={() => handleMoveUp(entry.index)}
            onMoveDown={() => handleMoveDown(entry.index)}
        />
    );

    return (
        <div className="w-full h-full flex flex-col">
            {error && (
                <div className="p-4">
                    <div className="flex items-center gap-2 p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg">
                        <i className="fa-sharp fa-solid fa-circle-exclamation" />
                        <span>{error}</span>
                        <button
                            className="ml-auto text-xs underline hover:text-red-300"
                            onClick={() => setError(null)}
                        >
                            Dismiss
                        </button>
                    </div>
                </div>
            )}
            <div className="flex-1 overflow-y-auto">
                <div className="flex flex-col gap-2 p-4">
                    {isAdding && (
                        <AddCommandForm
                            isSaving={isSaving}
                            existingGroups={existingGroups}
                            onSubmit={handleAdd}
                            onCancel={() => setIsAdding(false)}
                        />
                    )}
                    {groupedCommands.ungrouped.length > 0 &&
                        groupedCommands.ungrouped.map(renderCommandCard)}
                    {[...groupedCommands.groups.entries()].map(([groupName, entries]) => (
                        <div key={groupName} className="flex flex-col gap-1">
                            <div className="px-4 py-1 text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                                {groupName}
                            </div>
                            {entries.map(renderCommandCard)}
                        </div>
                    ))}
                </div>
            </div>
            <div className="border-t border-zinc-700">
                <div
                    className="flex items-center justify-center gap-2 p-3 hover:bg-zinc-700/50 cursor-pointer transition-colors"
                    onClick={() => {
                        setIsAdding(true);
                        setEditingIndex(null);
                    }}
                >
                    <i className="fa-sharp fa-solid fa-plus text-accent-500" />
                    <span className="font-medium text-accent-500">Add Command</span>
                </div>
                <VariableReferencePanel />
            </div>
        </div>
    );
});

QuickCommandsContent.displayName = "QuickCommandsContent";
