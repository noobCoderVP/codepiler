"use client";

import { createElement, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Check, CornerDownLeft, Search, SquareChevronRight } from "lucide-react";
import { DialogOverlay } from "@/components/ui/dialog";
import { getFileIcon } from "@/lib/file-icons";
import { fuzzyMatch } from "@/lib/fuzzy";
import { useModKey } from "@/lib/use-mod-key";
import { parseTabId } from "@/lib/tabs";
import { openFile, useEditorStore } from "@/store/editor-store";
import { useRepoStore } from "@/store/repo-store";
import { useSelectionStore } from "@/store/selection-store";
import { Command, getCommands, runEditorAction } from "./commands";
import { activeCodeEditor } from "./EditorGroup";

/** More results than this aren't drawn; typing more narrows them down. */
const MAX_RESULTS = 60;

type Result =
    | { kind: "file"; path: string; positions: number[] }
    | { kind: "command"; command: Command; positions: number[] }
    | { kind: "line"; line: number | null };

/** Every path starts with the project folder, so it is left out of matching and labels. */
const withoutRoot = (path: string, prefix: string) =>
    path.startsWith(prefix) ? path.slice(prefix.length) : path;

/**
 * Go to File: type part of a file's name or path to open it. Start with ">" to run a command,
 * ":" to go to a line of the open file, or "@" to go to a symbol in it.
 */
export default function QuickOpen({
    open,
    initialQuery = "",
    onOpenChange
}: {
    open: boolean;
    initialQuery?: string;
    onOpenChange: (open: boolean) => void;
}) {
    // what to do once the dialog has closed and given focus back, e.g. move the cursor
    const afterClose = useRef<(() => void) | null>(null);

    return (
        <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
            <DialogPrimitive.Portal>
                <DialogOverlay />
                <DialogPrimitive.Content
                    aria-describedby={undefined}
                    onCloseAutoFocus={(event) => {
                        const run = afterClose.current;
                        afterClose.current = null;
                        if (!run) return;
                        event.preventDefault();
                        run();
                    }}
                    className="fixed left-1/2 top-[12vh] z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] shadow-[0_24px_80px_rgba(15,23,42,0.25)] focus:outline-none"
                >
                    <DialogPrimitive.Title className="sr-only">Go to file</DialogPrimitive.Title>
                    {/* mounted only while open, so each opening starts afresh */}
                    <QuickOpenList
                        initialQuery={initialQuery}
                        onClose={(then) => {
                            afterClose.current = then ?? null;
                            onOpenChange(false);
                        }}
                    />
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}

function QuickOpenList({
    initialQuery,
    onClose
}: {
    initialQuery: string;
    onClose: (then?: () => void) => void;
}) {
    const files = useRepoStore((s) => s.files);
    const repoName = useRepoStore((s) => s.repoName);
    const tabs = useEditorStore((s) => s.tabs);
    const selected = useSelectionStore((s) => s.selected);
    const mod = useModKey();

    const [query, setQuery] = useState(initialQuery);
    const deferredQuery = useDeferredValue(query);
    const [highlighted, setActive] = useState(0);
    const listRef = useRef<HTMLUListElement>(null);

    const prefix = repoName ? `${repoName}/` : "";
    const mode = query.startsWith(">") ? "command" : query.startsWith(":") ? "line" : "file";

    const results = useMemo<Result[]>(() => {
        if (deferredQuery.startsWith(">")) {
            const text = deferredQuery.slice(1);
            const matches: (Result & { kind: "command"; score: number })[] = [];
            for (const command of getCommands(mod)) {
                const match = fuzzyMatch(text, command.title);
                if (match) matches.push({ kind: "command", command, ...match });
            }
            // with nothing typed, keep the list's own order
            return text.trim() ? matches.sort((a, b) => b.score - a.score) : matches;
        }

        if (deferredQuery.startsWith(":")) {
            const line = Number.parseInt(deferredQuery.slice(1), 10);
            return [{ kind: "line", line: Number.isFinite(line) && line > 0 ? line : null }];
        }

        if (!deferredQuery.trim()) {
            // open tabs first, then the rest of the project
            const fileTabs = tabs.filter((id) => parseTabId(id).kind === "file");
            const open = new Set(fileTabs);
            return [...fileTabs, ...files.map((f) => f.path).filter((path) => !open.has(path))]
                .slice(0, MAX_RESULTS)
                .map((path) => ({ kind: "file", path, positions: [] }));
        }

        const matches: (Result & { kind: "file"; score: number })[] = [];
        for (const file of files) {
            const match = fuzzyMatch(deferredQuery, withoutRoot(file.path, prefix));
            if (match) matches.push({ kind: "file", path: file.path, ...match });
        }
        return matches.sort((a, b) => b.score - a.score).slice(0, MAX_RESULTS);
    }, [deferredQuery, files, tabs, prefix, mod]);
    // the results may have shrunk since a row was highlighted
    const active = Math.min(highlighted, Math.max(results.length - 1, 0));

    useEffect(() => {
        listRef.current
            ?.querySelector(`[data-index="${active}"]`)
            ?.scrollIntoView({ block: "nearest" });
    }, [active]);

    const choose = (result: Result) => {
        if (result.kind === "file") {
            openFile(result.path, { pin: true });
            onClose();
        } else if (result.kind === "command") {
            onClose(result.command.run);
        } else if (result.line !== null) {
            const line = result.line;
            onClose(() => {
                const editor = activeCodeEditor();
                if (!editor) return;
                editor.setPosition({ lineNumber: line, column: 1 });
                editor.revealLineInCenter(line);
                editor.focus();
            });
        }
    };

    const onChange = (value: string) => {
        // "@" hands over to the editor's own symbol list
        if (value === "@") {
            onClose(() => runEditorAction("editor.action.quickOutline"));
            return;
        }
        setQuery(value);
        setActive(0);
    };

    const onKeyDown = (event: React.KeyboardEvent) => {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            const step = event.key === "ArrowDown" ? 1 : -1;
            setActive((active + step + results.length) % Math.max(results.length, 1));
        } else if (event.key === "Enter" && results[active]) {
            event.preventDefault();
            choose(results[active]);
        }
    };

    const placeholder =
        mode === "command"
            ? "Type a command"
            : mode === "line"
              ? "Type a line number"
              : "Search files by name (> for commands, : for a line, @ for symbols)";

    return (
        <>
            <label className="flex items-center gap-2 border-b border-[var(--border)] px-4 py-3">
                {mode === "command" ? (
                    <SquareChevronRight size={15} className="shrink-0 text-[var(--accent)]" />
                ) : (
                    <Search size={15} className="shrink-0 text-[var(--text-secondary)]" />
                )}
                <input
                    autoFocus
                    value={query}
                    onChange={(e) => onChange(e.target.value)}
                    onKeyDown={onKeyDown}
                    placeholder={placeholder}
                    aria-label={placeholder}
                    role="combobox"
                    aria-expanded
                    aria-controls="quick-open-results"
                    aria-activedescendant={results[active] ? `quick-open-${active}` : undefined}
                    className="w-full bg-transparent text-sm text-[var(--text-primary)] outline-none"
                />
            </label>

            {results.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-[var(--text-secondary)]">
                    {mode === "command" ? "No commands match" : "No files match"} &ldquo;
                    {mode === "command" ? query.slice(1) : query}&rdquo;.
                </p>
            ) : (
                <ul
                    ref={listRef}
                    id="quick-open-results"
                    role="listbox"
                    aria-label={mode === "command" ? "Commands" : "Files"}
                    className="max-h-[50vh] overflow-y-auto p-1.5"
                >
                    {results.map((result, index) => (
                        <li
                            key={
                                result.kind === "file"
                                    ? result.path
                                    : result.kind === "command"
                                      ? result.command.id
                                      : "line"
                            }
                            id={`quick-open-${index}`}
                            data-index={index}
                            role="option"
                            aria-selected={index === active}
                            onMouseMove={() => setActive(index)}
                            onClick={() => choose(result)}
                            className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm ${
                                index === active ? "bg-[var(--accent-soft)]" : ""
                            }`}
                        >
                            {result.kind === "file" ? (
                                <FileRow
                                    path={result.path}
                                    label={withoutRoot(result.path, prefix)}
                                    positions={result.positions}
                                    inPrompt={selected.has(result.path)}
                                />
                            ) : result.kind === "command" ? (
                                <>
                                    <span className="min-w-0 flex-1 truncate">
                                        <Highlighted
                                            text={result.command.title}
                                            start={0}
                                            positions={result.positions}
                                            className="text-[var(--text-primary)]"
                                        />
                                    </span>
                                    {result.command.keys && (
                                        <kbd className="shrink-0 rounded border border-[var(--border)] px-1.5 text-[11px] text-[var(--text-secondary)]">
                                            {result.command.keys}
                                        </kbd>
                                    )}
                                </>
                            ) : (
                                <span className="flex items-center gap-2 text-[var(--text-secondary)]">
                                    <CornerDownLeft size={13} />
                                    {result.line === null
                                        ? "Type the number of a line in the open file"
                                        : `Go to line ${result.line}`}
                                </span>
                            )}
                        </li>
                    ))}
                </ul>
            )}
        </>
    );
}

function FileRow({
    path,
    label,
    positions,
    inPrompt
}: {
    path: string;
    label: string;
    positions: number[];
    inPrompt: boolean;
}) {
    const slash = label.lastIndexOf("/");
    return (
        <>
            {createElement(getFileIcon(path), { size: 15, className: "shrink-0" })}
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
            {inPrompt && (
                <span
                    title="In the prompt"
                    className="flex shrink-0 items-center gap-1 text-[11px] text-[var(--success)]"
                >
                    <Check size={12} />
                    In prompt
                </span>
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
