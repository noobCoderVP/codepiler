"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
    FolderTree,
    Search,
    ChevronsUpDown,
    ChevronsDownUp,
    ListOrdered,
    X,
    Undo2,
    LocateFixed
} from "lucide-react";
import { useRepoStore } from "@/store/repo-store";
import { useSelectionStore } from "@/store/selection-store";
import { toggleFollowActiveFile, useUiStore } from "@/store/ui-store";
import { useEditorStore } from "@/store/editor-store";
import { useShortcut } from "@/lib/use-shortcut";
import { filterTreeByQuery, filterTreeByFile } from "@/lib/filter-tree";
import { flattenTree, folderPaths } from "@/lib/flatten-tree";
import { getExtension } from "@/lib/paths";
import { perfEnd, perfReport } from "@/lib/perf";
import { Tooltip, TooltipProvider } from "@/components/ui/tooltip";
import { RepoNode } from "@/types/repo";
import TreeNode from "./TreeNode";
import FileListView, { FileRow } from "./FileListView";
import TypeFilter from "./TypeFilter";
import {
    TokenRange,
    TokenRangeInputs,
    TokenRangeMenu,
    inRange,
    parseRange
} from "./TokenRangeFilter";

type View = "tree" | "list";

/** Dispatched on window, with a file path as detail, to scroll the tree to that file. */
export const REVEAL_EVENT = "codepiler:reveal";

/**
 * Scrolls the file tree to `path`, opening its folders. Unless `quiet`, also opens the file
 * panel and clears filters that hide the file, as an explicit "show me" would.
 */
export function revealInTree(path: string, { quiet = false } = {}) {
    if (!quiet) useUiStore.setState({ mobileTab: "files" });
    window.dispatchEvent(new CustomEvent(REVEAL_EVENT, { detail: { path, quiet } }));
}

/** Dispatched on window to switch the explorer to the "By size" list, e.g. when over budget. */
export const SHOW_LARGEST_EVENT = "codepiler:show-largest";

/**
 * Shows the files by size wherever the file panel is: the side-by-side layout opens the panel
 * if it is collapsed, and phones switch to the Files tab.
 */
export function showLargestFiles() {
    useUiStore.setState({ mobileTab: "files" });
    window.dispatchEvent(new Event(SHOW_LARGEST_EVENT));
}

const VIEW_STORAGE_KEY = "codepiler_explorer_view";

const NO_RANGE: TokenRange = { min: "", max: "" };

/** Projects up to this many files open fully; bigger ones open only their top two levels. */
const OPEN_ALL_UP_TO = 500;

function defaultOpenFolders(tree: RepoNode[], fileCount: number) {
    return new Set(folderPaths(tree, fileCount <= OPEN_ALL_UP_TO ? Infinity : 1));
}

function readSavedView(): View {
    try {
        return localStorage.getItem(VIEW_STORAGE_KEY) === "list" ? "list" : "tree";
    } catch {
        return "tree";
    }
}

export default function RepoTree() {
    const tree = useRepoStore((s) => s.tree);
    const files = useRepoStore((s) => s.files);
    const tokenMap = useRepoStore((s) => s.tokenMap);
    const [view, setViewState] = useState<View>(readSavedView);
    const [query, setQuery] = useState("");
    const [types, setTypes] = useState<Set<string>>(new Set());
    const [range, setRange] = useState<TokenRange>(NO_RANGE);
    const [customRange, setCustomRange] = useState(false);
    const [openFolders, setOpenFolders] = useState(() => defaultOpenFolders(tree, files.length));
    const [openFoldersOf, setOpenFoldersOf] = useState(tree);
    // a new import starts from the default open folders again
    if (openFoldersOf !== tree) {
        setOpenFoldersOf(tree);
        setOpenFolders(defaultOpenFolders(tree, files.length));
    }
    const treeScrollRef = useRef<HTMLDivElement>(null);
    // selection before the last bulk action, offered back as "Undo" for a few seconds
    const [undoSelection, setUndoSelection] = useState<string[] | null>(null);
    const searchRef = useRef<HTMLInputElement>(null);

    useShortcut("/", () => searchRef.current?.focus());

    const setView = (next: View) => {
        setViewState(next);
        try {
            localStorage.setItem(VIEW_STORAGE_KEY, next);
        } catch {
            // storage unavailable: the view just isn't remembered
        }
    };

    // where revealInTree asked to scroll, once the tree shows that row
    const [revealing, setRevealing] = useState<string | null>(null);
    const filteringRef = useRef(false);

    useEffect(() => {
        const onReveal = (event: Event) => {
            const { path, quiet } = (event as CustomEvent<{ path: string; quiet: boolean }>).detail;
            if (quiet && filteringRef.current) return;
            if (!quiet) {
                setViewState("tree");
                setQuery("");
                setTypes(new Set());
                setRange(NO_RANGE);
            }
            // open every folder above the file
            setOpenFolders((previous) => {
                const parts = path.split("/");
                const next = new Set(previous);
                for (let i = 1; i < parts.length; i++) next.add(parts.slice(0, i).join("/"));
                return next.size === previous.size ? previous : next;
            });
            setRevealing(path);
        };
        window.addEventListener(REVEAL_EVENT, onReveal);
        return () => window.removeEventListener(REVEAL_EVENT, onReveal);
    }, []);

    useEffect(() => {
        const showLargest = () => setViewState("list");
        window.addEventListener(SHOW_LARGEST_EVENT, showLargest);
        return () => window.removeEventListener(SHOW_LARGEST_EVENT, showLargest);
    }, []);

    // performance timing (off unless enabled): a new import has painted after two frames
    useEffect(() => {
        if (!files.length) return;
        const frame = requestAnimationFrame(() =>
            requestAnimationFrame(() => {
                perfEnd("render");
                perfReport();
            })
        );
        return () => cancelAnimationFrame(frame);
    }, [files]);

    useEffect(() => {
        if (!undoSelection) return;
        const timer = window.setTimeout(() => setUndoSelection(null), 8000);
        return () => window.clearTimeout(timer);
    }, [undoSelection]);

    const undo = () => {
        if (undoSelection) useSelectionStore.getState().setInitialSelection(undoSelection);
        setUndoSelection(null);
    };

    // file types ordered by how many files use them
    const typeCounts = useMemo(() => {
        const counts = new Map<string, number>();
        for (const file of files) {
            const ext = getExtension(file.path);
            counts.set(ext, (counts.get(ext) ?? 0) + 1);
        }
        return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    }, [files]);

    // the token range is a size tool, so it only applies in the By size view
    const parsed = parseRange(range);
    const min = view === "list" ? parsed.min : null;
    const max = view === "list" ? parsed.max : null;
    // filtering follows the typed text a moment behind, so typing stays smooth on big projects
    const deferredQuery = useDeferredValue(query);
    const q = deferredQuery.trim().toLowerCase();
    const filtering = q !== "" || types.size > 0 || min !== null || max !== null;
    useEffect(() => {
        filteringRef.current = filtering;
    });

    // one rule for "is this file shown", shared by the tree, the list and "Select shown"
    const keep = useMemo(() => {
        return (path: string) => {
            if (types.size > 0 && !types.has(getExtension(path))) return false;
            return inRange(tokenMap[path] ?? 0, { min, max });
        };
    }, [types, tokenMap, min, max]);

    const filteredTree = useMemo(
        () => filterTreeByFile(filterTreeByQuery(tree, deferredQuery), keep),
        [tree, deferredQuery, keep]
    );

    const toggleOpen = useCallback((path: string) => {
        setOpenFolders((previous) => {
            const next = new Set(previous);
            if (!next.delete(path)) next.add(path);
            return next;
        });
    }, []);

    // the tree as the rows to draw; every folder is open while filtering, as it shows matches
    const treeRows = useMemo(
        () => flattenTree(filteredTree, filtering ? () => true : (path) => openFolders.has(path)),
        [filteredTree, filtering, openFolders]
    );

    // each folder's total over the files shown below it, worked out once instead of per row
    const folderTokens = useMemo(() => {
        const totals = new Map<string, number>();
        const sum = (nodes: RepoNode[]): number => {
            let total = 0;
            for (const node of nodes) {
                if (node.type === "file") {
                    total += tokenMap[node.path] ?? 0;
                } else {
                    const folderTotal = sum(node.children ?? []);
                    totals.set(node.path, folderTotal);
                    total += folderTotal;
                }
            }
            return total;
        };
        sum(filteredTree);
        return totals;
    }, [filteredTree, tokenMap]);

    // only the rows on screen are drawn, so big projects scroll and update quickly
    // eslint-disable-next-line react-hooks/incompatible-library -- no React Compiler here
    const treeVirtualizer = useVirtualizer({
        count: treeRows.length,
        getScrollElement: () => treeScrollRef.current,
        estimateSize: () => 28,
        overscan: 12
    });

    useEffect(() => {
        if (!revealing || view !== "tree") return;
        const index = treeRows.findIndex((row) => row.node.path === revealing);
        if (index === -1) return;
        treeVirtualizer.scrollToIndex(index, { align: "auto" });
        setRevealing(null);
    }, [revealing, treeRows, view, treeVirtualizer]);

    // with "follow" on, the tree keeps the file being edited in view
    const follow = useUiStore((s) => s.followActiveFile);
    useEffect(() => {
        if (!follow) return;
        const reveal = (path: string | null) => path && revealInTree(path, { quiet: true });
        reveal(useEditorStore.getState().activeFile);
        return useEditorStore.subscribe((state, prev) => {
            if (state.activeFile !== prev.activeFile) reveal(state.activeFile);
        });
    }, [follow]);

    const lowerPaths = useMemo(() => files.map((f) => f.path.toLowerCase()), [files]);

    const rows: FileRow[] = useMemo(
        () =>
            files
                .filter((f, i) => (!q || lowerPaths[i].includes(q)) && keep(f.path))
                .map((f) => ({ path: f.path, size: f.size, tokens: tokenMap[f.path] ?? 0 })),
        [files, lowerPaths, q, keep, tokenMap]
    );

    // token counts after search and type filters, so the size presets can show live counts
    const rangeCandidates = useMemo(
        () =>
            files
                .filter(
                    (f, i) =>
                        (!q || lowerPaths[i].includes(q)) &&
                        (types.size === 0 || types.has(getExtension(f.path)))
                )
                .map((f) => tokenMap[f.path] ?? 0),
        [files, lowerPaths, q, types, tokenMap]
    );

    const shownPaths = useMemo(
        () =>
            view === "list" ? rows.map((r) => r.path) : filteredTree.flatMap((n) => n.filePaths),
        [view, rows, filteredTree]
    );

    const bulkChange = (action: "selectMany" | "deselectMany") => {
        const store = useSelectionStore.getState();
        setUndoSelection(Array.from(store.selected));
        store[action](shownPaths);
    };

    const changeRange = (next: TokenRange) => {
        setRange(next);
        setCustomRange(false);
    };

    const resetFilters = () => {
        setQuery("");
        setTypes(new Set());
        setRange(NO_RANGE);
        setCustomRange(false);
    };

    if (!tree.length) {
        return (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-center text-[var(--text-secondary)]">
                <FolderTree className="h-8 w-8 opacity-60" />
                <p className="text-sm font-medium text-[var(--text-primary)]">
                    No repository loaded
                </p>
                <p className="max-w-xs text-xs">
                    Import a folder or ZIP above, or try the sample project, to see its files here.
                </p>
            </div>
        );
    }

    return (
        <TooltipProvider>
            <div data-tour="tree" className="flex h-full flex-col">
                <div className="mb-2 space-y-2.5 border-b border-[var(--border)] pb-3">
                    {/* View switch */}
                    <div className="flex items-center gap-2">
                        <div className="flex flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-subtle)] p-1 shadow-[inset_0_1px_2px_rgba(15,23,42,0.06)]">
                            {(
                                [
                                    { key: "tree", label: "Tree", icon: FolderTree },
                                    { key: "list", label: "By size", icon: ListOrdered }
                                ] as const
                            ).map(({ key, label, icon: Icon }) => (
                                <button
                                    key={key}
                                    onClick={() => setView(key)}
                                    aria-pressed={view === key}
                                    className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-1.5 text-sm font-semibold transition ${
                                        view === key
                                            ? "bg-[var(--control)] text-[var(--accent)] shadow-[var(--shadow-control)] ring-1 ring-[var(--border-strong)]"
                                            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                                    }`}
                                >
                                    <Icon size={15} />
                                    {label}
                                </button>
                            ))}
                        </div>

                        {view === "tree" && (
                            <>
                                <Tooltip content="Expand all folders">
                                    <button
                                        aria-label="Expand all folders"
                                        onClick={() => setOpenFolders(new Set(folderPaths(tree)))}
                                        className="btn btn-secondary btn-icon"
                                    >
                                        <ChevronsUpDown size={14} />
                                    </button>
                                </Tooltip>
                                <Tooltip content="Collapse all folders">
                                    <button
                                        aria-label="Collapse all folders"
                                        onClick={() => setOpenFolders(new Set())}
                                        className="btn btn-secondary btn-icon"
                                    >
                                        <ChevronsDownUp size={14} />
                                    </button>
                                </Tooltip>
                                <Tooltip
                                    content={
                                        follow
                                            ? "Following the open file: click to stop"
                                            : "Follow the open file in the tree"
                                    }
                                >
                                    <button
                                        aria-label="Follow the open file"
                                        aria-pressed={follow}
                                        onClick={toggleFollowActiveFile}
                                        className={`btn btn-icon ${follow ? "btn-primary" : "btn-secondary"}`}
                                    >
                                        <LocateFixed size={14} />
                                    </button>
                                </Tooltip>
                            </>
                        )}
                    </div>

                    {/* Search */}
                    <label className="input flex items-center gap-2 px-3 py-2">
                        <Search size={15} className="shrink-0 text-[var(--text-secondary)]" />
                        <input
                            ref={searchRef}
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            aria-keyshortcuts="/"
                            title="Search files or folders (/)"
                            placeholder="Search files or folders"
                            className="w-full bg-transparent text-sm text-[var(--text-primary)] outline-none"
                        />
                        {query && (
                            <button
                                onClick={() => setQuery("")}
                                aria-label="Clear search"
                                className="shrink-0 rounded p-0.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            >
                                <X size={14} />
                            </button>
                        )}
                    </label>

                    {/* Filters */}
                    <div className="flex items-center gap-2">
                        <TypeFilter typeCounts={typeCounts} selected={types} onChange={setTypes} />
                        {view === "list" && (
                            <TokenRangeMenu
                                range={range}
                                custom={customRange}
                                tokens={rangeCandidates}
                                onChange={changeRange}
                                onCustom={() => setCustomRange(true)}
                            />
                        )}
                    </div>

                    {view === "list" && customRange && (
                        <TokenRangeInputs
                            range={range}
                            onChange={setRange}
                            onClose={() => changeRange(NO_RANGE)}
                        />
                    )}

                    {/* Bulk actions act on exactly what is shown */}
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="mr-auto flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                            {filtering
                                ? `Showing ${shownPaths.length} of ${files.length}`
                                : `${files.length} files`}
                            {filtering && (
                                <button
                                    onClick={resetFilters}
                                    className="font-semibold text-[var(--accent)] hover:underline"
                                >
                                    Reset
                                </button>
                            )}
                            {undoSelection && (
                                <button
                                    onClick={undo}
                                    className="flex items-center gap-1 font-semibold text-[var(--accent)] hover:underline"
                                >
                                    <Undo2 size={12} />
                                    Undo
                                </button>
                            )}
                        </span>
                        <button
                            onClick={() => bulkChange("selectMany")}
                            className="btn btn-secondary btn-sm"
                        >
                            {filtering ? "Select shown" : "Select all"}
                        </button>
                        <button
                            onClick={() => bulkChange("deselectMany")}
                            className="btn btn-secondary btn-sm"
                        >
                            {filtering ? "Deselect shown" : "Clear"}
                        </button>
                    </div>
                </div>

                {shownPaths.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-muted)] px-4 py-6 text-center text-sm text-[var(--text-secondary)]">
                        No files match these filters.{" "}
                        <button
                            onClick={resetFilters}
                            className="font-semibold text-[var(--accent)] hover:underline"
                        >
                            Reset filters
                        </button>
                    </div>
                ) : view === "list" ? (
                    <FileListView
                        rows={rows}
                        onSelectShown={() => bulkChange("selectMany")}
                        onDeselectShown={() => bulkChange("deselectMany")}
                    />
                ) : (
                    <div ref={treeScrollRef} className="flex-1 overflow-auto pr-1">
                        <div
                            className="relative w-full"
                            style={{ height: treeVirtualizer.getTotalSize() }}
                        >
                            {treeVirtualizer.getVirtualItems().map((item) => {
                                const { node, depth } = treeRows[item.index];
                                return (
                                    <div
                                        key={node.path}
                                        data-index={item.index}
                                        ref={treeVirtualizer.measureElement}
                                        className="absolute left-0 top-0 w-full"
                                        style={{ transform: `translateY(${item.start}px)` }}
                                    >
                                        <TreeNode
                                            node={node}
                                            depth={depth}
                                            isOpen={filtering || openFolders.has(node.path)}
                                            onToggleOpen={toggleOpen}
                                            tokens={
                                                node.type === "file"
                                                    ? (tokenMap[node.path] ?? 0)
                                                    : (folderTokens.get(node.path) ?? 0)
                                            }
                                        />
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>
        </TooltipProvider>
    );
}
