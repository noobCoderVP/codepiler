"use client";

import { createElement, memo, useRef } from "react";
import { ChevronRight, ChevronDown, Folder } from "lucide-react";
import { useSelectionStore } from "@/store/selection-store";
import { openFile, splitRight, useEditorStore } from "@/store/editor-store";
import Checkbox from "@/components/ui/checkbox";
import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuSeparator,
    ContextMenuTrigger
} from "@/components/ui/context-menu";
import CompareMenuItems from "@/components/viewer/CompareMenuItems";
import DependencyMenuItems from "@/components/deps/DependencyMenuItems";
import { deleteFile } from "@/store/file-actions";
import { askNewFile, askRename } from "./FileNameDialog";
import { copyForPrompt, copyPath } from "@/components/viewer/copy-for-prompt";
import { TREE_DRAG_TYPE } from "@/lib/drag-types";
import { getFileIcon } from "@/lib/file-icons";
import { formatTokenCount } from "@/lib/token-utils";
import { RepoNode } from "@/types/repo";

type Props = {
    node: RepoNode;
    depth: number;
    /** Folders only: whether its contents are shown below it. */
    isOpen: boolean;
    onToggleOpen: (folderPath: string) => void;
    /** The file's tokens, or for a folder the total of the files shown below it. */
    tokens: number;
};

// One row of the explorer; RepoTree draws only the rows on screen. Rows read only their own
// slice of the stores, so ticking a file re-renders the rows whose checkbox changes.
const TreeNode = memo(function TreeNode({ node, depth, isOpen, onToggleOpen, tokens }: Props) {
    const toggle = useSelectionStore((s) => s.toggle);
    const toggleMany = useSelectionStore((s) => s.toggleMany);
    const isActiveFile = useEditorStore((s) => node.type === "file" && node.path === s.activeFile);
    const edited = useEditorStore((s) => node.type === "file" && node.path in s.originals);
    const created = useEditorStore((s) => node.type === "file" && s.created.has(node.path));
    // A dialog opened from the menu waits for it to close: the menu gives focus back to the row
    // as it closes, which would take it from the dialog.
    const afterClose = useRef<(() => void) | null>(null);
    const runAfterClose = (event: Event) => {
        const run = afterClose.current;
        if (!run) return;
        afterClose.current = null;
        event.preventDefault();
        run();
    };
    const range = useSelectionStore((s) =>
        node.type === "file" ? s.ranges[node.path] : undefined
    );

    const filePaths = node.filePaths;

    const selectedCount = useSelectionStore((s) => {
        let count = 0;
        for (const path of filePaths) {
            if (s.selected.has(path)) count++;
        }
        return count;
    });

    const checked = selectedCount === filePaths.length && filePaths.length > 0;
    const indeterminate = selectedCount > 0 && selectedCount < filePaths.length;

    const row = (
        <div
            className={`flex items-center gap-1.5 rounded-md px-2 py-2.5 text-[13px] transition-colors md:py-1 ${
                isActiveFile ? "bg-[var(--accent-soft)]" : "hover:bg-[var(--surface-subtle)]"
            }`}
            style={{ paddingLeft: depth * 12 }}
            // files can be dragged into the editor, or onto its right side to open beside it
            draggable={node.type === "file"}
            onDragStart={(event) => {
                event.dataTransfer.setData(TREE_DRAG_TYPE, node.path);
                event.dataTransfer.effectAllowed = "copy";
            }}
        >
            {node.type === "folder" ? (
                <button
                    aria-label={isOpen ? "Collapse folder" : "Expand folder"}
                    aria-expanded={isOpen}
                    onClick={() => onToggleOpen(node.path)}
                    className="flex w-4 items-center justify-center text-[var(--text-secondary)]"
                >
                    {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                </button>
            ) : (
                <div className="w-4" />
            )}

            <Checkbox
                checked={checked}
                indeterminate={indeterminate}
                label={
                    node.type === "file"
                        ? checked
                            ? "Remove from prompt"
                            : "Include in prompt"
                        : checked
                          ? "Remove folder from prompt"
                          : "Include whole folder in prompt"
                }
                onChange={() => {
                    if (node.type === "file") toggle(node.path);
                    else toggleMany(filePaths);
                }}
            />

            {node.type === "folder" ? (
                <Folder size={16} color="#f59e0b" className="shrink-0" />
            ) : (
                createElement(getFileIcon(node.name), {
                    size: 16,
                    className: "shrink-0",
                    color: isActiveFile ? "#2563eb" : "#64748b"
                })
            )}

            {node.type === "file" ? (
                <button
                    onClick={() => openFile(node.path)}
                    onDoubleClick={() => openFile(node.path, { pin: true })}
                    title={`Open ${node.name} (double-click to keep it open)`}
                    className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left transition hover:text-[var(--accent)]"
                >
                    <span
                        className={`truncate ${
                            checked ? "text-[var(--text-primary)]" : "text-[var(--text-secondary)]"
                        }`}
                    >
                        {node.name}
                        {edited && (
                            <span
                                title="Edited"
                                className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-[var(--warning)] align-middle"
                            />
                        )}
                        {created && (
                            <span
                                title="New: not in the imported project"
                                className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-[var(--success)] align-middle"
                            />
                        )}
                        {range && (
                            <span
                                title={`Only lines ${range.start}–${range.end} are in the prompt`}
                                className="ml-1.5 text-[10px] tabular-nums text-[var(--accent)]"
                            >
                                L{range.start}–{range.end}
                            </span>
                        )}
                    </span>
                    {tokens > 0 && (
                        <span className="shrink-0 rounded-full bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                            {formatTokenCount(tokens)}
                        </span>
                    )}
                </button>
            ) : (
                <button
                    onClick={() => onToggleOpen(node.path)}
                    aria-expanded={isOpen}
                    className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
                >
                    <span className="truncate text-[var(--text-primary)]">{node.name}</span>
                    {tokens > 0 && (
                        <span className="shrink-0 rounded-full bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                            {formatTokenCount(tokens)}
                        </span>
                    )}
                </button>
            )}
        </div>
    );

    if (node.type !== "file") {
        return (
            <ContextMenu>
                <ContextMenuTrigger asChild>{row}</ContextMenuTrigger>
                <ContextMenuContent onCloseAutoFocus={runAfterClose}>
                    <ContextMenuItem
                        onSelect={() => (afterClose.current = () => askNewFile(node.path))}
                    >
                        New file…
                    </ContextMenuItem>
                </ContextMenuContent>
            </ContextMenu>
        );
    }
    return (
        <ContextMenu>
            <ContextMenuTrigger asChild>{row}</ContextMenuTrigger>
            <ContextMenuContent onCloseAutoFocus={runAfterClose}>
                <ContextMenuItem onSelect={() => openFile(node.path, { pin: true })}>
                    Open
                </ContextMenuItem>
                <ContextMenuItem onSelect={() => splitRight(node.path)}>
                    Open to the side
                </ContextMenuItem>
                <ContextMenuSeparator />
                <ContextMenuItem onSelect={() => toggle(node.path)}>
                    {checked ? "Remove from prompt" : "Add to prompt"}
                </ContextMenuItem>
                <DependencyMenuItems path={node.path} />
                <ContextMenuSeparator />
                <CompareMenuItems path={node.path} />
                <ContextMenuSeparator />
                <ContextMenuItem onSelect={() => void copyForPrompt(node.path)}>
                    Copy file with its path
                </ContextMenuItem>
                <ContextMenuItem onSelect={() => void copyPath(node.path)}>
                    Copy path
                </ContextMenuItem>
                <ContextMenuSeparator />
                <ContextMenuItem onSelect={() => (afterClose.current = () => askRename(node.path))}>
                    Rename…
                </ContextMenuItem>
                <ContextMenuItem onSelect={() => deleteFile(node.path)}>Delete</ContextMenuItem>
            </ContextMenuContent>
        </ContextMenu>
    );
});

export default TreeNode;
