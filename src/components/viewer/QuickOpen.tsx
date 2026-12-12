"use client";

import { createElement, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Check, Search } from "lucide-react";
import { DialogOverlay } from "@/components/ui/dialog";
import { getFileIcon } from "@/lib/file-icons";
import { fuzzyMatch } from "@/lib/fuzzy";
import { openFile, useEditorStore } from "@/store/editor-store";
import { useRepoStore } from "@/store/repo-store";
import { useSelectionStore } from "@/store/selection-store";

/** More results than this aren't drawn; typing more narrows them down. */
const MAX_RESULTS = 60;

type Result = { path: string; positions: number[] };

/** Every path starts with the project folder, so it is left out of matching and labels. */
const withoutRoot = (path: string, prefix: string) =>
    path.startsWith(prefix) ? path.slice(prefix.length) : path;

/** Go to File: type part of a file's name or path to open it. */
export default function QuickOpen({
    open,
    onOpenChange
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    return (
        <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
            <DialogPrimitive.Portal>
                <DialogOverlay />
                <DialogPrimitive.Content
                    aria-describedby={undefined}
                    className="fixed left-1/2 top-[12vh] z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] shadow-[0_24px_80px_rgba(15,23,42,0.25)] focus:outline-none"
                >
                    <DialogPrimitive.Title className="sr-only">Go to file</DialogPrimitive.Title>
                    {/* mounted only while open, so each opening starts with an empty search */}
                    <QuickOpenList onClose={() => onOpenChange(false)} />
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}

function QuickOpenList({ onClose }: { onClose: () => void }) {
    const files = useRepoStore((s) => s.files);
    const repoName = useRepoStore((s) => s.repoName);
    const tabs = useEditorStore((s) => s.tabs);
    const selected = useSelectionStore((s) => s.selected);

    const [query, setQuery] = useState("");
    const deferredQuery = useDeferredValue(query);
    const [highlighted, setActive] = useState(0);
    const listRef = useRef<HTMLUListElement>(null);

    const prefix = repoName ? `${repoName}/` : "";

    const results = useMemo<Result[]>(() => {
        if (!deferredQuery.trim()) {
            // open tabs first, then the rest of the project
            const open = new Set(tabs);
            return [...tabs, ...files.map((f) => f.path).filter((path) => !open.has(path))]
                .slice(0, MAX_RESULTS)
                .map((path) => ({ path, positions: [] }));
        }

        const matches: (Result & { score: number })[] = [];
        for (const file of files) {
            const match = fuzzyMatch(deferredQuery, withoutRoot(file.path, prefix));
            if (match) matches.push({ path: file.path, ...match });
        }
        return matches.sort((a, b) => b.score - a.score).slice(0, MAX_RESULTS);
    }, [deferredQuery, files, tabs, prefix]);
    // the results may have shrunk since a row was highlighted
    const active = Math.min(highlighted, Math.max(results.length - 1, 0));

    useEffect(() => {
        listRef.current
            ?.querySelector(`[data-index="${active}"]`)
            ?.scrollIntoView({ block: "nearest" });
    }, [active]);

    const choose = (path: string) => {
        openFile(path, { pin: true });
        onClose();
    };

    const onKeyDown = (event: React.KeyboardEvent) => {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            const step = event.key === "ArrowDown" ? 1 : -1;
            setActive((active + step + results.length) % Math.max(results.length, 1));
        } else if (event.key === "Enter" && results[active]) {
            event.preventDefault();
            choose(results[active].path);
        }
    };

    return (
        <>
            <label className="flex items-center gap-2 border-b border-[var(--border)] px-4 py-3">
                <Search size={15} className="shrink-0 text-[var(--text-secondary)]" />
                <input
                    autoFocus
                    value={query}
                    onChange={(e) => {
                        setQuery(e.target.value);
                        setActive(0);
                    }}
                    onKeyDown={onKeyDown}
                    placeholder="Search files by name"
                    aria-label="Search files by name"
                    role="combobox"
                    aria-expanded
                    aria-controls="quick-open-results"
                    aria-activedescendant={results[active] ? `quick-open-${active}` : undefined}
                    className="w-full bg-transparent text-sm text-[var(--text-primary)] outline-none"
                />
            </label>

            {results.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-[var(--text-secondary)]">
                    No files match &ldquo;{query}&rdquo;.
                </p>
            ) : (
                <ul
                    ref={listRef}
                    id="quick-open-results"
                    role="listbox"
                    aria-label="Files"
                    className="max-h-[50vh] overflow-y-auto p-1.5"
                >
                    {results.map(({ path, positions }, index) => {
                        const label = withoutRoot(path, prefix);
                        const slash = label.lastIndexOf("/");
                        return (
                            <li
                                key={path}
                                id={`quick-open-${index}`}
                                data-index={index}
                                role="option"
                                aria-selected={index === active}
                                onMouseMove={() => setActive(index)}
                                onClick={() => choose(path)}
                                className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm ${
                                    index === active ? "bg-[var(--accent-soft)]" : ""
                                }`}
                            >
                                {createElement(getFileIcon(path), {
                                    size: 15,
                                    className: "shrink-0"
                                })}
                                <span className="min-w-0 flex-1 truncate">
                                    <Highlighted
                                        text={label.slice(slash + 1)}
                                        start={slash + 1}
                                        positions={positions}
                                        className="font-medium text-[var(--text-primary)]"
                                    />
                                    {slash > 0 && (
                                        <Highlighted
                                            text={` ${label.slice(0, slash)}`}
                                            start={-1}
                                            positions={positions}
                                            className="text-xs text-[var(--text-secondary)]"
                                        />
                                    )}
                                </span>
                                {selected.has(path) && (
                                    <span
                                        title="In the prompt"
                                        className="flex shrink-0 items-center gap-1 text-[11px] text-[var(--success)]"
                                    >
                                        <Check size={12} />
                                        In prompt
                                    </span>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
        </>
    );
}

/** `text` with the characters at `positions` (counted from `start` in the matched label) in bold. */
function Highlighted({
    text,
    start,
    positions,
    className
}: {
    text: string;
    start: number;
    positions: number[];
    className: string;
}) {
    const marked = new Set(positions);
    const any = [...marked].some((position) => position >= start && position < start + text.length);
    if (!any) return <span className={className}>{text}</span>;

    return (
        <span className={className}>
            {text.split("").map((char, index) =>
                marked.has(start + index) ? (
                    <mark key={index} className="bg-transparent font-bold text-[var(--accent)]">
                        {char}
                    </mark>
                ) : (
                    char
                )
            )}
        </span>
    );
}
