"use client";

import { createElement, useEffect, useMemo, useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
    CaseSensitive,
    ChevronDown,
    ChevronRight,
    Loader2,
    Regex,
    WholeWord,
    X
} from "lucide-react";
import Checkbox from "@/components/ui/checkbox";
import { getFileIcon } from "@/lib/file-icons";
import { FileMatches, SearchOptions, SearchResult } from "@/lib/search-core";
import { searchProject, SearchProgress } from "@/lib/search";
import { openFileAt } from "@/store/editor-store";
import { useRepoStore } from "@/store/repo-store";
import { useSelectionStore } from "@/store/selection-store";
import { useUiStore } from "@/store/ui-store";

/** Dispatched on window, with optional text as detail, to show the search and focus it. */
export const OPEN_SEARCH_EVENT = "codepiler:open-search";

export function openSearch(text?: string) {
    // on phones the search is on the Files tab
    useUiStore.setState({ mobileTab: "files" });
    window.dispatchEvent(new CustomEvent(OPEN_SEARCH_EVENT, { detail: text }));
}

type Flags = Omit<SearchOptions, "query">;

type Row =
    | { type: "file"; file: FileMatches; open: boolean }
    | { type: "match"; path: string; match: FileMatches["matches"][number] };

/** Search across the text of every file, with results grouped by file. */
export default function SearchPanel({
    inputRef
}: {
    inputRef: React.RefObject<HTMLInputElement | null>;
}) {
    const files = useRepoStore((s) => s.files);
    const repoName = useRepoStore((s) => s.repoName);
    const [query, setQuery] = useState("");
    const [flags, setFlags] = useState<Flags>({
        caseSensitive: false,
        wholeWord: false,
        regex: false
    });
    const [result, setResult] = useState<SearchResult | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [progress, setProgress] = useState<SearchProgress | null>(null);
    const [closed, setClosed] = useState<Set<string>>(new Set());
    const scrollRef = useRef<HTMLDivElement>(null);

    // Ctrl+Shift+F with a word selected in the editor searches for it
    useEffect(() => {
        const onOpen = (event: Event) => {
            const text = (event as CustomEvent<string | undefined>).detail;
            if (text) setQuery(text);
        };
        window.addEventListener(OPEN_SEARCH_EVENT, onOpen);
        return () => window.removeEventListener(OPEN_SEARCH_EVENT, onOpen);
    }, []);

    // searches again a moment after the query, its options or the files change
    useEffect(() => {
        if (!query) {
            setResult(null);
            setError(null);
            setProgress(null);
            return;
        }
        let current = true;
        const timer = window.setTimeout(() => {
            void searchProject({ query, ...flags }, (p) => current && setProgress(p)).then(
                (outcome) => {
                    if (!current || outcome.status === "cancelled") return;
                    setProgress(null);
                    if (outcome.status === "error") {
                        setError(outcome.error);
                        setResult(null);
                    } else {
                        setError(null);
                        setResult(outcome.result);
                    }
                }
            );
        }, 200);
        return () => {
            current = false;
            window.clearTimeout(timer);
        };
    }, [query, flags, files]);

    const rows = useMemo<Row[]>(() => {
        const list: Row[] = [];
        for (const file of result?.files ?? []) {
            const open = !closed.has(file.path);
            list.push({ type: "file", file, open });
            if (open) {
                for (const match of file.matches)
                    list.push({ type: "match", path: file.path, match });
            }
        }
        return list;
    }, [result, closed]);

    // eslint-disable-next-line react-hooks/incompatible-library -- no React Compiler here
    const virtualizer = useVirtualizer({
        count: rows.length,
        getScrollElement: () => scrollRef.current,
        estimateSize: () => 24,
        overscan: 20
    });

    const toggleFlag = (flag: keyof Flags) => setFlags((f) => ({ ...f, [flag]: !f[flag] }));
    const toggleOpen = (path: string) =>
        setClosed((previous) => {
            const next = new Set(previous);
            if (!next.delete(path)) next.add(path);
            return next;
        });

    const prefix = repoName ? `${repoName}/` : "";
    const shownPath = (path: string) =>
        path.startsWith(prefix) ? path.slice(prefix.length) : path;
    const matchCount = result?.files.reduce((sum, f) => sum + f.matches.length, 0) ?? 0;

    return (
        <div className="flex h-full min-h-0 flex-col gap-2">
            <div className="input flex items-center gap-1 px-2 py-1.5">
                <input
                    ref={inputRef}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(event) => {
                        // the editor's own keys for these options
                        if (!event.altKey) return;
                        const flag = ({ c: "caseSensitive", w: "wholeWord", r: "regex" } as const)[
                            event.code.slice(3).toLowerCase() as "c" | "w" | "r"
                        ];
                        if (!flag) return;
                        event.preventDefault();
                        // Alt+W would also reach the page's shortcuts and close the open tab
                        event.stopPropagation();
                        toggleFlag(flag);
                    }}
                    placeholder="Search in all files"
                    aria-label="Search in all files"
                    className="min-w-0 flex-1 bg-transparent px-1 text-sm text-[var(--text-primary)] outline-none"
                />
                {query && (
                    <button
                        onClick={() => setQuery("")}
                        aria-label="Clear search"
                        className="rounded p-0.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                        <X size={14} />
                    </button>
                )}
                <FlagButton
                    on={flags.caseSensitive}
                    onClick={() => toggleFlag("caseSensitive")}
                    label="Match case (Alt+C)"
                >
                    <CaseSensitive size={15} />
                </FlagButton>
                <FlagButton
                    on={flags.wholeWord}
                    onClick={() => toggleFlag("wholeWord")}
                    label="Match whole word (Alt+W)"
                >
                    <WholeWord size={15} />
                </FlagButton>
                <FlagButton
                    on={flags.regex}
                    onClick={() => toggleFlag("regex")}
                    label="Use regular expression (Alt+R)"
                >
                    <Regex size={15} />
                </FlagButton>
            </div>

            <div
                aria-live="polite"
                className="flex min-h-5 items-center gap-2 px-1 text-xs text-[var(--text-secondary)]"
            >
                {error ? (
                    <span className="text-[var(--danger)]">{error}</span>
                ) : progress ? (
                    <>
                        <Loader2 size={12} className="animate-spin" />
                        Searching… {progress.searched.toLocaleString()} of{" "}
                        {progress.total.toLocaleString()} files
                    </>
                ) : result ? (
                    result.total === 0 ? (
                        "No results"
                    ) : (
                        <>
                            <span className="mr-auto">
                                {result.truncated
                                    ? `Showing ${matchCount.toLocaleString()} of ${result.total.toLocaleString()} results`
                                    : `${result.total.toLocaleString()} result${result.total === 1 ? "" : "s"}`}{" "}
                                in {result.files.length} file{result.files.length === 1 ? "" : "s"}
                            </span>
                            <button
                                onClick={() =>
                                    useSelectionStore
                                        .getState()
                                        .selectMany(result.files.map((f) => f.path))
                                }
                                title="Tick every file with a result"
                                className="shrink-0 font-semibold text-[var(--accent)] hover:underline"
                            >
                                Add all to prompt
                            </button>
                        </>
                    )
                ) : (
                    query === "" && `Searches the text of all ${files.length} files.`
                )}
            </div>

            <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto">
                <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
                    {virtualizer.getVirtualItems().map((item) => {
                        const row = rows[item.index];
                        return (
                            <div
                                key={
                                    row.type === "file"
                                        ? row.file.path
                                        : `${row.path}:${row.match.line}:${row.match.column}`
                                }
                                data-index={item.index}
                                ref={virtualizer.measureElement}
                                className="absolute left-0 top-0 w-full"
                                style={{ transform: `translateY(${item.start}px)` }}
                            >
                                {row.type === "file" ? (
                                    <FileHeader
                                        file={row.file}
                                        open={row.open}
                                        label={shownPath(row.file.path)}
                                        onToggle={() => toggleOpen(row.file.path)}
                                    />
                                ) : (
                                    <button
                                        onClick={() =>
                                            openFileAt(row.path, row.match.line, {
                                                column: row.match.column,
                                                length: row.match.length
                                            })
                                        }
                                        title={`Line ${row.match.line}`}
                                        className="flex w-full items-baseline gap-2 rounded-md py-0.5 pl-8 pr-2 text-left font-mono text-xs text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"
                                    >
                                        <span className="truncate">
                                            {row.match.preview.slice(0, row.match.previewStart)}
                                            <mark className="rounded-sm bg-[var(--accent-soft)] text-[var(--text-primary)]">
                                                {row.match.preview.slice(
                                                    row.match.previewStart,
                                                    row.match.previewStart + row.match.previewLength
                                                )}
                                            </mark>
                                            {row.match.preview.slice(
                                                row.match.previewStart + row.match.previewLength
                                            )}
                                        </span>
                                        <span className="ml-auto shrink-0 tabular-nums opacity-70">
                                            {row.match.line}
                                        </span>
                                    </button>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}

function FileHeader({
    file,
    open,
    label,
    onToggle
}: {
    file: FileMatches;
    open: boolean;
    label: string;
    onToggle: () => void;
}) {
    const inPrompt = useSelectionStore((s) => s.selected.has(file.path));
    const toggle = useSelectionStore((s) => s.toggle);
    const slash = label.lastIndexOf("/");

    return (
        <div className="flex items-center gap-1.5 rounded-md px-1 py-1 text-[13px] hover:bg-[var(--surface-subtle)]">
            <button
                onClick={onToggle}
                aria-label={open ? "Hide results" : "Show results"}
                aria-expanded={open}
                className="flex w-4 items-center justify-center text-[var(--text-secondary)]"
            >
                {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
            <Checkbox
                checked={inPrompt}
                onChange={() => toggle(file.path)}
                label={inPrompt ? "Remove from prompt" : "Include in prompt"}
            />
            {createElement(getFileIcon(label), { size: 14, className: "shrink-0" })}
            <button
                onClick={onToggle}
                className="flex min-w-0 flex-1 items-baseline gap-1.5 text-left"
            >
                <span className="truncate font-medium text-[var(--text-primary)]">
                    {label.slice(slash + 1)}
                </span>
                {slash > 0 && (
                    <span className="truncate text-[11px] text-[var(--text-secondary)]">
                        {label.slice(0, slash)}
                    </span>
                )}
            </button>
            <span className="shrink-0 rounded-full bg-[var(--surface-muted)] px-1.5 text-[10px] font-medium tabular-nums text-[var(--text-secondary)]">
                {file.matches.length}
            </span>
        </div>
    );
}

function FlagButton({
    on,
    onClick,
    label,
    children
}: {
    on: boolean;
    onClick: () => void;
    label: string;
    children: React.ReactNode;
}) {
    return (
        <button
            onClick={onClick}
            aria-pressed={on}
            aria-label={label}
            title={label}
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded ${
                on
                    ? "bg-[var(--accent-soft)] text-[var(--accent)] ring-1 ring-[var(--accent)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
            }`}
        >
            {children}
        </button>
    );
}
