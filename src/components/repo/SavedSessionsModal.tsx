"use client";

import { useEffect, useMemo, useState } from "react";
import {
    BookOpen,
    Trash2,
    FolderOpen,
    Save,
    AlertTriangle,
    Search,
    ArrowUpDown,
    X
} from "lucide-react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useSessionsStore, SessionSummary } from "@/store/sessions-store";
import { useRepoStore } from "@/store/repo-store";
import { useSelectionStore } from "@/store/selection-store";
import { restorePrompt, usePromptStore } from "@/store/prompt-store";
import { loadSaved } from "@/lib/repo-loader";
import { flushEdits } from "@/store/editor-store";
import { formatTokenCount } from "@/lib/token-utils";

type Props = {
    onClose: () => void;
    /**
     * Set when the current project can be saved: the token total of the prompt as shown.
     * The project, selection and prompt settings are read from the stores when saving.
     */
    save?: { totalTokens: number } | null;
    /** Open on the save form instead of the list. */
    startOnSave?: boolean;
};

function DeleteConfirmDialog({
    session,
    onConfirm,
    onCancel
}: {
    session: SessionSummary | null;
    onConfirm: () => void;
    onCancel: () => void;
}) {
    // Enter activates whichever button has focus, so Enter on Cancel cancels.
    return (
        <Dialog open={session !== null} onOpenChange={(open) => !open && onCancel()}>
            <DialogContent className="w-[calc(100%-2rem)] max-w-sm p-6">
                <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 dark:bg-red-950/30">
                        <AlertTriangle size={18} className="text-red-500" />
                    </div>
                    <div>
                        <DialogTitle>Delete session?</DialogTitle>
                        <DialogDescription>
                            This will permanently remove &quot;{session?.name}&quot;.
                        </DialogDescription>
                    </div>
                </div>

                <div className="mt-5 flex justify-end gap-2">
                    <button onClick={onCancel} className="btn btn-secondary btn-lg">
                        Cancel
                    </button>
                    <button
                        onClick={onConfirm}
                        className="btn btn-lg bg-red-500 text-white shadow-sm hover:bg-red-600"
                    >
                        Delete
                    </button>
                </div>
            </DialogContent>
        </Dialog>
    );
}

const formatDate = (ts: number) =>
    new Date(ts).toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });

export default function SavedSessionsModal({ onClose, save, startOnSave = false }: Props) {
    const sessions = useSessionsStore((s) => s.sessions);
    const loadFromStorage = useSessionsStore((s) => s.loadFromStorage);
    const saveSession = useSessionsStore((s) => s.saveSession);
    const loadSessionFiles = useSessionsStore((s) => s.loadSessionFiles);
    const deleteSession = useSessionsStore((s) => s.deleteSession);
    const repoName = useRepoStore((s) => s.repoName);
    const fileCount = useRepoStore((s) => s.files.length);
    const selectedCount = useSelectionStore((s) => s.selected.size);

    const [tab, setTab] = useState<"list" | "save">(save && startOnSave ? "save" : "list");
    const [sessionName, setSessionName] = useState("");
    const [saving, setSaving] = useState(false);
    const [savedFlash, setSavedFlash] = useState(false);
    const [loadingId, setLoadingId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [confirmDelete, setConfirmDelete] = useState<SessionSummary | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [sortBy, setSortBy] = useState<"date" | "name" | "tokens">("date");
    const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");

    useEffect(() => {
        void loadFromStorage();
    }, [loadFromStorage]);

    const handleSave = async () => {
        // `saving` also covers the "Saved!" pause, so a repeated Enter can't save twice
        if (!save || !repoName || !sessionName.trim() || saving) return;
        setSaving(true);

        // the session keeps the files as edited, including the last keystrokes
        flushEdits();
        const { format, modelName, systemPrompt, systemLabel, task, taskLabel, includeTree } =
            usePromptStore.getState();
        const ok = await saveSession({
            name: sessionName.trim(),
            repoName,
            timestamp: Date.now(),
            files: useRepoStore.getState().files,
            selected: Array.from(useSelectionStore.getState().selected),
            ranges: useSelectionStore.getState().ranges,
            totalTokens: save.totalTokens,
            prompt: { format, modelName, systemPrompt, systemLabel, task, taskLabel, includeTree }
        });

        if (!ok) {
            setSaving(false);
            setError(
                "Couldn't save: browser storage is full or blocked. Delete an older session, then try again."
            );
            return;
        }
        setError(null);
        setSavedFlash(true);
        setTimeout(() => {
            setSavedFlash(false);
            setSaving(false);
            setTab("list");
            setSessionName("");
        }, 900);
    };

    const handleLoad = async (session: SessionSummary) => {
        setLoadingId(session.id);
        setError(null);

        const files = await loadSessionFiles(session.id);
        const ok = files !== null && (await loadSaved(files, session.selected));
        setLoadingId(null);

        if (!ok) {
            setError(
                files === null
                    ? "Couldn't read that session from browser storage."
                    : "Couldn't open that session. If an import is running, wait for it to finish."
            );
            return;
        }
        if (session.prompt) restorePrompt(session.prompt);
        if (session.ranges) useSelectionStore.getState().setRanges(session.ranges);
        onClose();
    };

    const handleConfirmDelete = () => {
        if (confirmDelete) void deleteSession(confirmDelete.id);
        setConfirmDelete(null);
    };

    const toggleSort = (col: "date" | "name" | "tokens") => {
        if (sortBy === col) {
            setSortDir((d) => (d === "desc" ? "asc" : "desc"));
        } else {
            setSortBy(col);
            setSortDir("desc");
        }
    };

    const filteredSessions = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const filtered = q
            ? sessions.filter(
                  (s) => s.name.toLowerCase().includes(q) || s.repoName.toLowerCase().includes(q)
              )
            : sessions;

        return [...filtered].sort((a, b) => {
            let cmp = 0;
            if (sortBy === "date") cmp = a.timestamp - b.timestamp;
            else if (sortBy === "name") cmp = a.name.localeCompare(b.name);
            else if (sortBy === "tokens") cmp = a.totalTokens - b.totalTokens;
            return sortDir === "desc" ? -cmp : cmp;
        });
    }, [sessions, searchQuery, sortBy, sortDir]);

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent
                onClose={onClose}
                className="flex max-h-[85vh] w-[calc(100%-2rem)] max-w-2xl flex-col sm:min-h-[520px]"
            >
                {/* Header */}
                <div className="flex items-center gap-2.5 border-b border-[var(--border)] px-6 py-4 pr-14">
                    <BookOpen size={17} className="text-[var(--accent)]" />
                    <DialogTitle>Saved sessions</DialogTitle>
                    <DialogPrimitive.Description className="sr-only">
                        Reopen a project you saved earlier, or save the current one.
                    </DialogPrimitive.Description>
                </div>

                {/* Tabs */}
                <div className="flex border-b border-[var(--border)]">
                    {(["list", "save"] as const).map((t) => (
                        <button
                            key={t}
                            onClick={() => setTab(t)}
                            disabled={t === "save" && !save}
                            aria-pressed={tab === t}
                            className={`px-6 py-3 text-sm font-semibold transition ${
                                tab === t
                                    ? "border-b-2 border-[var(--accent)] text-[var(--accent)]"
                                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40"
                            }`}
                        >
                            {t === "list" ? "All sessions" : "Save current"}
                        </button>
                    ))}
                </div>

                {error && (
                    <p role="alert" className="px-6 pt-3 text-sm text-[var(--danger)]">
                        {error}
                    </p>
                )}

                {/* Save tab */}
                {tab === "save" && save && (
                    <form
                        className="flex flex-1 flex-col justify-center gap-5 overflow-y-auto px-6 py-8"
                        onSubmit={(event) => {
                            event.preventDefault();
                            void handleSave();
                        }}
                    >
                        <div className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-5 py-4 text-sm">
                            <p>
                                <span className="font-semibold text-[var(--text-primary)]">
                                    Project:{" "}
                                </span>
                                <span className="text-[var(--text-secondary)]">
                                    {repoName} ({fileCount} files)
                                </span>
                            </p>
                            <p>
                                <span className="font-semibold text-[var(--text-primary)]">
                                    Files selected:{" "}
                                </span>
                                <span className="text-[var(--text-secondary)]">
                                    {selectedCount}
                                </span>
                            </p>
                            <p>
                                <span className="font-semibold text-[var(--text-primary)]">
                                    Prompt tokens:{" "}
                                </span>
                                <span className="text-[var(--text-secondary)]">
                                    {formatTokenCount(save.totalTokens)}
                                </span>
                            </p>
                            <p className="text-xs text-[var(--text-secondary)]">
                                Your instructions, question, format and model are saved too.
                            </p>
                        </div>

                        <label className="block">
                            <span className="mb-2 block text-sm font-semibold text-[var(--text-primary)]">
                                Session name
                            </span>
                            <input
                                autoFocus
                                value={sessionName}
                                onChange={(e) => setSessionName(e.target.value)}
                                placeholder="e.g. Auth refactor context"
                                className="input px-4 py-3 text-sm"
                            />
                        </label>

                        <button
                            type="submit"
                            disabled={!sessionName.trim() || saving}
                            className="btn btn-primary btn-lg py-3"
                        >
                            <Save size={15} />
                            {savedFlash ? "Saved!" : "Save session"}
                        </button>
                    </form>
                )}

                {/* List tab */}
                {tab === "list" &&
                    (sessions.length === 0 ? (
                        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
                            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--surface-muted)]">
                                <BookOpen
                                    size={24}
                                    className="text-[var(--text-secondary)] opacity-60"
                                />
                            </div>
                            <div>
                                <p className="text-base font-semibold text-[var(--text-primary)]">
                                    No saved sessions yet
                                </p>
                                <p className="mt-1.5 max-w-xs text-sm text-[var(--text-secondary)]">
                                    Save your project, file selection and instructions to pick up
                                    where you left off, without importing again.
                                </p>
                            </div>
                            {save && (
                                <button
                                    onClick={() => setTab("save")}
                                    className="btn btn-primary btn-lg mt-2"
                                >
                                    <Save size={14} />
                                    Save current selection
                                </button>
                            )}
                        </div>
                    ) : (
                        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                            {/* Search + sort toolbar */}
                            <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] px-4 py-2.5">
                                <label className="input flex min-w-[10rem] flex-1 items-center gap-2 px-3 py-1.5">
                                    <Search
                                        size={13}
                                        className="shrink-0 text-[var(--text-secondary)]"
                                    />
                                    <input
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="Search by name or project…"
                                        aria-label="Search sessions"
                                        className="w-full bg-transparent text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-secondary)]"
                                    />
                                    {searchQuery && (
                                        <button
                                            onClick={() => setSearchQuery("")}
                                            aria-label="Clear search"
                                            className="shrink-0 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                                        >
                                            <X size={11} />
                                        </button>
                                    )}
                                </label>
                                <span className="text-xs text-[var(--text-secondary)]">Sort:</span>
                                {(["date", "name", "tokens"] as const).map((col) => (
                                    <button
                                        key={col}
                                        onClick={() => toggleSort(col)}
                                        aria-pressed={sortBy === col}
                                        className={`btn btn-secondary btn-sm ${
                                            sortBy === col
                                                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                                                : ""
                                        }`}
                                    >
                                        {col === "date"
                                            ? "Date"
                                            : col === "name"
                                              ? "Name"
                                              : "Tokens"}
                                        {sortBy === col && (
                                            <ArrowUpDown size={10} className="opacity-70" />
                                        )}
                                    </button>
                                ))}
                            </div>

                            <div className="flex-1 overflow-y-auto">
                                {filteredSessions.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center gap-2 py-12 text-center text-sm text-[var(--text-secondary)]">
                                        <Search size={20} className="opacity-40" />
                                        No sessions match &quot;{searchQuery}&quot;
                                    </div>
                                ) : (
                                    <table className="w-full">
                                        <thead className="sticky top-0 bg-[var(--surface-muted)]">
                                            <tr className="text-left text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                                                <th className="px-4 py-3 sm:px-6">Name</th>
                                                <th className="hidden px-3 py-3 sm:table-cell">
                                                    Project
                                                </th>
                                                <th className="px-3 py-3 text-center">Files</th>
                                                <th className="px-3 py-3 text-center">Tokens</th>
                                                <th className="hidden px-3 py-3 sm:table-cell">
                                                    Saved
                                                </th>
                                                <th className="px-3 py-3 text-center">
                                                    <span className="sr-only">Actions</span>
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="text-sm">
                                            {filteredSessions.map((session) => (
                                                <tr
                                                    key={session.id}
                                                    className="border-t border-[var(--border)] hover:bg-[var(--surface-muted)]"
                                                >
                                                    <td className="px-4 py-3.5 font-medium text-[var(--text-primary)] sm:px-6">
                                                        {session.name}
                                                    </td>
                                                    <td className="hidden max-w-[7rem] truncate px-3 py-3.5 text-[var(--text-secondary)] sm:table-cell">
                                                        {session.repoName}
                                                    </td>
                                                    <td className="px-3 py-3.5 text-center text-[var(--text-secondary)]">
                                                        {session.selected.length}
                                                    </td>
                                                    <td className="px-3 py-3.5 text-center">
                                                        <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--accent)]">
                                                            {formatTokenCount(session.totalTokens)}
                                                        </span>
                                                    </td>
                                                    <td className="hidden px-3 py-3.5 text-sm text-[var(--text-secondary)] sm:table-cell">
                                                        {formatDate(session.timestamp)}
                                                    </td>
                                                    <td className="px-3 py-3.5">
                                                        <div className="flex items-center justify-center gap-2">
                                                            <button
                                                                onClick={() =>
                                                                    void handleLoad(session)
                                                                }
                                                                disabled={loadingId !== null}
                                                                title="Load this session into the workspace"
                                                                className="btn btn-primary btn-sm"
                                                            >
                                                                <FolderOpen size={13} />
                                                                {loadingId === session.id
                                                                    ? "Loading…"
                                                                    : "Load"}
                                                            </button>
                                                            <button
                                                                onClick={() =>
                                                                    setConfirmDelete(session)
                                                                }
                                                                aria-label={`Delete ${session.name}`}
                                                                title="Delete session"
                                                                className="btn btn-secondary btn-sm px-1.5 text-red-500 hover:border-red-300 hover:bg-red-50 dark:hover:bg-red-950/30"
                                                            >
                                                                <Trash2 size={13} />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>
                        </div>
                    ))}

                <DeleteConfirmDialog
                    session={confirmDelete}
                    onConfirm={handleConfirmDelete}
                    onCancel={() => setConfirmDelete(null)}
                />
            </DialogContent>
        </Dialog>
    );
}
