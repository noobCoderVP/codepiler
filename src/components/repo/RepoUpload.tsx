"use client";

import { useEffect, useState } from "react";
import {
    AlertCircle,
    CheckCircle,
    ChevronDown,
    FolderUp,
    Loader2,
    UploadCloud,
    X
} from "lucide-react";
import { motion } from "framer-motion";

import { useRepoStore } from "@/store/repo-store";
import { useRepoImport } from "./useRepoImport";
import GitHubImport from "./GitHubImport";
import ImportProgress from "./ImportProgress";
import { FaGithub } from "react-icons/fa";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";

export default function RepoUpload() {
    const files = useRepoStore((s) => s.files);
    const repoName = useRepoStore((s) => s.repoName);
    const summary = useRepoStore((s) => s.summary);
    // each new import produces a new summary object, so it shows again after the next import
    const [dismissedSummary, setDismissedSummary] = useState<typeof summary>(null);
    const [showGitHub, setShowGitHub] = useState(false);
    const error = useRepoStore((s) => s.error);
    const { loading, dragActive, dropHandlers, inputs, openFolder, openZip } = useRepoImport();

    const loaded = files.length > 0;

    // the link form has done its job once an import succeeds
    useEffect(
        () =>
            useRepoStore.subscribe((state, prev) => {
                if (prev.loading && !state.loading && !state.error) setShowGitHub(false);
            }),
        []
    );

    return (
        <motion.div
            data-tour="upload"
            {...dropHandlers}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className={`rounded-xl border px-3 py-2.5 transition-all duration-200 ${
                dragActive
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]/55 shadow-lg"
                    : "border-[var(--border-strong)] bg-[var(--surface-muted)]"
            }`}
        >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--surface)] text-[var(--accent)] shadow-sm">
                    {loading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                    ) : loaded ? (
                        <CheckCircle className="h-4 w-4 text-[var(--success)]" />
                    ) : (
                        <UploadCloud className="h-4 w-4" />
                    )}
                </div>

                {loading ? (
                    <ImportProgress className="min-w-0 flex-1" />
                ) : (
                    <div className="min-w-0 flex-1">
                        <p
                            title={loaded ? (repoName ?? undefined) : undefined}
                            className="truncate text-xs font-semibold text-[var(--text-primary)]"
                        >
                            {dragActive
                                ? "Drop to import"
                                : loaded
                                  ? `${repoName} · ${files.length} files`
                                  : "Import a project"}
                        </p>
                        <p className="truncate text-[11px] text-[var(--text-secondary)]">
                            {loaded
                                ? "Drop another folder or ZIP to replace"
                                : "Drop a folder or ZIP here"}
                        </p>
                    </div>
                )}

                {/* hidden during an import so the progress gets the room; once a project is open,
                    the import buttons fold into one menu so its name has room */}
                {loading ? null : loaded ? (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button className="btn btn-secondary btn-sm shrink-0">
                                Replace
                                <ChevronDown size={12} className="opacity-60" />
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={openFolder}>Folder…</DropdownMenuItem>
                            <DropdownMenuItem onSelect={openZip}>ZIP file…</DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => setShowGitHub(true)}>
                                GitHub link…
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                ) : (
                    // a row of their own: beside the label they don't fit the narrow file panel
                    <div className="flex w-full flex-wrap gap-1.5">
                        <button onClick={openFolder} className="btn btn-primary btn-sm">
                            <FolderUp size={13} />
                            Folder
                        </button>

                        <button onClick={openZip} className="btn btn-secondary btn-sm">
                            <UploadCloud size={13} />
                            ZIP
                        </button>

                        <button
                            onClick={() => setShowGitHub((v) => !v)}
                            aria-expanded={showGitHub}
                            title="Import a public GitHub repository"
                            className="btn btn-secondary btn-sm"
                        >
                            <FaGithub size={13} />
                            GitHub
                        </button>
                    </div>
                )}
            </div>

            {showGitHub && (
                <div className="mt-2">
                    <GitHubImport autoFocus />
                </div>
            )}

            {loaded && summary && summary !== dismissedSummary && !error && (
                <div className="mt-2 flex items-start gap-2">
                    <p className="flex-1 text-[11px] leading-4 text-[var(--text-secondary)]">
                        <span className="font-semibold text-[var(--text-primary)]">
                            {summary.preselected} key files pre-selected.
                        </span>{" "}
                        {summary.skipped > 0 &&
                            `${summary.skipped} skipped (dependencies, binaries, build output, lockfiles, secrets such as .env, .gitignore, >200 KB). `}
                        Adjust the selection below.
                        {summary.warning && (
                            <span className="mt-1 flex items-start gap-1 font-medium text-[var(--warning)]">
                                <AlertCircle size={12} className="mt-0.5 shrink-0" />
                                {summary.warning}
                            </span>
                        )}
                    </p>
                    <button
                        onClick={() => setDismissedSummary(summary)}
                        aria-label="Dismiss import summary"
                        title="Dismiss"
                        className="shrink-0 rounded p-0.5 text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
                    >
                        <X size={13} />
                    </button>
                </div>
            )}

            {error && (
                <p
                    role="alert"
                    className="mt-2 flex items-start gap-1.5 text-[11px] leading-4 text-[var(--danger)]"
                >
                    <AlertCircle size={12} className="mt-0.5 shrink-0" />
                    {error}
                </p>
            )}

            {inputs}
        </motion.div>
    );
}
