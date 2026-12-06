"use client";

import { createElement, memo } from "react";
import { ChevronRight, ChevronDown, Folder } from "lucide-react";
import { useSelectionStore } from "@/store/selection-store";
import { showFile, useViewerStore } from "@/store/viewer-store";
import Checkbox from "@/components/ui/checkbox";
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
    const isActiveFile = useViewerStore(
        (s) => node.type === "file" && node.path === (s.previewPath ?? s.activePath)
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

    const handleFileClick = () => {
        if (node.type === "file") showFile(node.path, checked);
    };

    return (
        <div
            className={`flex items-center gap-2 rounded-md px-2 py-2.5 text-[14px] font-medium transition-colors md:py-1.5 ${
                isActiveFile ? "bg-[var(--accent-soft)]" : "hover:bg-[var(--surface-subtle)]"
            }`}
            style={{ paddingLeft: depth * 16 }}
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
                <Folder size={18} color="#f59e0b" />
            ) : (
                createElement(getFileIcon(node.name), {
                    size: 18,
                    color: isActiveFile ? "#2563eb" : "#64748b"
                })
            )}

            {node.type === "file" ? (
                <button
                    onClick={handleFileClick}
                    title={checked ? "Jump to this file in the prompt" : "Preview this file"}
                    className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left transition hover:text-[var(--accent)]"
                >
                    <span
                        className={`truncate text-[14px] font-medium ${
                            checked ? "text-[var(--text-primary)]" : "text-[var(--text-secondary)]"
                        }`}
                    >
                        {node.name}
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
                    <span className="truncate text-[14px] font-medium text-[var(--text-primary)]">
                        {node.name}
                    </span>
                    {tokens > 0 && (
                        <span className="shrink-0 rounded-full bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                            {formatTokenCount(tokens)}
                        </span>
                    )}
                </button>
            )}
        </div>
    );
});

export default TreeNode;
