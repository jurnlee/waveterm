// Copyright 2026, Command Line Inc.
// SPDX-License-Identifier: Apache-2.0

import { getBlockComponentModel, getFocusedBlockId } from "@/app/store/global";
import { modalsModel } from "@/app/store/modalmodel";
import { RpcApi } from "@/app/store/wshclientapi";
import { TabRpcClient } from "@/app/store/wshrpcutil";
import { cn, fireAndForget } from "@/util/util";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReactDOM from "react-dom";

interface QuickCommandPaletteProps {}

const QuickCommandPalette = React.memo((_: QuickCommandPaletteProps) => {
    const [search, setSearch] = useState("");
    const [selectedIndex, setSelectedIndex] = useState(0);
    const [commands, setCommands] = useState<QuickCommandType[]>([]);
    const [loading, setLoading] = useState(true);
    const [resolvedPreview, setResolvedPreview] = useState<string | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const listRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        fireAndForget(async () => {
            try {
                const result = await RpcApi.GetQuickCommandsCommand(TabRpcClient);
                setCommands(result ?? []);
            } catch {
                setCommands([]);
            } finally {
                setLoading(false);
            }
        });
    }, []);

    useEffect(() => {
        inputRef.current?.focus();
    }, []);

    const filteredCommands = useMemo(() => {
        if (search == "") return commands;
        const lower = search.toLowerCase();
        return commands.filter(
            (cmd) =>
                cmd.name.toLowerCase().includes(lower) ||
                cmd.command.toLowerCase().includes(lower) ||
                (cmd.description != null && cmd.description.toLowerCase().includes(lower))
        );
    }, [search, commands]);

    const groupedCommands = useMemo(() => {
        const groups = new Map<string, QuickCommandType[]>();
        for (const cmd of filteredCommands) {
            const group = cmd.group ?? "";
            if (!groups.has(group)) {
                groups.set(group, []);
            }
            groups.get(group).push(cmd);
        }
        return groups;
    }, [filteredCommands]);

    const flatList = useMemo(() => {
        const result: QuickCommandType[] = [];
        for (const cmds of groupedCommands.values()) {
            result.push(...cmds);
        }
        return result;
    }, [groupedCommands]);

    useEffect(() => {
        setSelectedIndex(0);
    }, [search]);

    useEffect(() => {
        if (flatList.length === 0) {
            setResolvedPreview(null);
            return;
        }
        const cmd = flatList[selectedIndex];
        if (cmd == null) {
            setResolvedPreview(null);
            return;
        }
        fireAndForget(async () => {
            try {
                const resolved = await RpcApi.ResolveQuickCommandVariablesCommand(TabRpcClient, {
                    template: cmd.command,
                });
                setResolvedPreview(resolved);
            } catch {
                setResolvedPreview(cmd.command);
            }
        });
    }, [selectedIndex, flatList]);

    useEffect(() => {
        if (listRef.current == null) return;
        const selected = listRef.current.querySelector("[data-selected='true']");
        selected?.scrollIntoView({ block: "nearest" });
    }, [selectedIndex]);

    const executeCommand = useCallback(
        (cmd: QuickCommandType) => {
            fireAndForget(async () => {
                try {
                    const resolved = await RpcApi.ResolveQuickCommandVariablesCommand(TabRpcClient, {
                        template: cmd.command,
                    });
                    const blockId = getFocusedBlockId();
                    if (blockId == null) return;
                    const bcm = getBlockComponentModel(blockId);
                    if (bcm?.viewModel?.viewType === "term" && bcm.viewModel.sendDataToController) {
                        bcm.viewModel.sendDataToController(resolved);
                        bcm.viewModel.giveFocus?.();
                    }
                } finally {
                    modalsModel.popModal();
                }
            });
        },
        []
    );

    const handleKeyDown = useCallback(
        (e: React.KeyboardEvent) => {
            if (e.key === "Escape") {
                e.preventDefault();
                modalsModel.popModal();
                return;
            }
            if (e.key === "ArrowDown") {
                e.preventDefault();
                setSelectedIndex((prev) => (prev + 1) % Math.max(flatList.length, 1));
                return;
            }
            if (e.key === "ArrowUp") {
                e.preventDefault();
                setSelectedIndex((prev) => (prev - 1 + flatList.length) % Math.max(flatList.length, 1));
                return;
            }
            if (e.key === "Enter") {
                e.preventDefault();
                const cmd = flatList[selectedIndex];
                if (cmd != null) {
                    executeCommand(cmd);
                }
                return;
            }
        },
        [flatList, selectedIndex, executeCommand]
    );

    const handleBackdropClick = useCallback(() => {
        modalsModel.popModal();
    }, []);

    const focusedBlockId = getFocusedBlockId();
    const hasNoTerminal = focusedBlockId == null;

    const renderContent = () => {
        if (hasNoTerminal) {
            return (
                <div className="px-4 py-8 text-center text-secondary">
                    <i className="fa-sharp fa-solid fa-terminal mr-2 opacity-50"></i>
                    No terminal block focused. Click on a terminal first.
                </div>
            );
        }

        if (loading) {
            return (
                <div className="px-4 py-8 text-center text-secondary">
                    <i className="fa-sharp fa-solid fa-spinner fa-spin mr-2"></i>
                    Loading commands...
                </div>
            );
        }

        if (commands.length === 0) {
            return (
                <div className="px-4 py-8 text-center text-secondary">
                    <i className="fa-sharp fa-solid fa-bolt mr-2 opacity-50"></i>
                    No quick commands configured.
                    <br />
                    <span className="text-xs mt-1 inline-block">
                        Add commands to your quickcommands.json file.
                    </span>
                </div>
            );
        }

        if (flatList.length === 0) {
            return (
                <div className="px-4 py-6 text-center text-secondary">
                    No commands match "{search}"
                </div>
            );
        }

        let itemIndex = 0;
        const groupEntries = Array.from(groupedCommands.entries());
        return (
            <div ref={listRef} className="overflow-y-auto max-h-[300px]">
                {groupEntries.map(([group, cmds]) => (
                    <div key={group}>
                        {group !== "" && (
                            <div className="px-3 py-1 text-xs font-semibold text-accent tracking-wider border-b border-border">
                                [{group}]
                            </div>
                        )}
                        {cmds.map((cmd) => {
                            const idx = itemIndex++;
                            const isSelected = idx === selectedIndex;
                            return (
                                <div
                                    key={`${group}-${cmd.name}-${idx}`}
                                    data-selected={isSelected}
                                    className={cn(
                                        "flex items-center gap-2 px-3 py-2 cursor-pointer transition-colors",
                                        isSelected
                                            ? "bg-accent/15 text-primary"
                                            : "text-primary hover:bg-hoverbg"
                                    )}
                                    onClick={() => executeCommand(cmd)}
                                    onMouseEnter={() => setSelectedIndex(idx)}
                                >
                                    <div className="flex-1 min-w-0">
                                        <div className="text-sm font-medium truncate">{cmd.name}</div>
                                        {cmd.description != null && (
                                            <div className="text-xs text-secondary truncate">{cmd.description}</div>
                                        )}
                                    </div>
                                    <div className="text-xs text-secondary font-mono truncate max-w-[200px]">
                                        {cmd.command}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ))}
            </div>
        );
    };

    const renderPreview = () => {
        if (resolvedPreview == null || hasNoTerminal || loading || flatList.length === 0) {
            return null;
        }
        return (
            <div className="border-t border-border px-3 py-2 flex items-center gap-2 bg-panel/50">
                <i className="fa-sharp fa-solid fa-chevron-right text-xs text-secondary"></i>
                <span className="text-xs font-mono text-secondary truncate flex-1">{resolvedPreview}</span>
            </div>
        );
    };

    const modal = (
        <div className="fixed inset-0 z-[9999] flex items-start justify-center pt-[15vh]" onKeyDown={handleKeyDown}>
            <div className="absolute inset-0 bg-black/50" onClick={handleBackdropClick}></div>
            <div className="relative w-[520px] max-w-[90vw] bg-panel border border-border rounded-lg shadow-2xl overflow-hidden flex flex-col">
                <div className="flex items-center gap-2 px-3 py-2 border-b border-border">
                    <i className="fa-sharp fa-solid fa-magnifying-glass text-secondary text-sm"></i>
                    <input
                        ref={inputRef}
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search commands..."
                        className="flex-1 bg-transparent border-none outline-none text-sm text-primary placeholder:text-secondary"
                    />
                    <span className="text-xs text-secondary border border-border rounded px-1.5 py-0.5">ESC</span>
                </div>
                {renderContent()}
                {renderPreview()}
            </div>
        </div>
    );

    return ReactDOM.createPortal(modal, document.body);
});

QuickCommandPalette.displayName = "QuickCommandPalette";

export { QuickCommandPalette };
