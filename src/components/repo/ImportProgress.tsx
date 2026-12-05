"use client";

import { cancelImport } from "@/lib/repo-loader";
import { LoadProgress, useRepoStore } from "@/store/repo-store";

export function progressLabel(progress: LoadProgress | null) {
    if (!progress) return "Reading files…";

    const { phase, done, total } = progress;
    if (phase === "counting") return `Counting tokens… ${Math.round((done / total) * 100)}%`;

    const verb = phase === "downloading" ? "Downloading" : "Reading";
    return `${verb} ${done.toLocaleString()} of ${total.toLocaleString()} files…`;
}

/** What an import is doing and how far it has got, as text and a bar, with a way to stop it. */
export default function ImportProgress({ className = "" }: { className?: string }) {
    const progress = useRepoStore((s) => s.progress);
    const pct = progress && progress.total > 0 ? (progress.done / progress.total) * 100 : null;

    return (
        <div className={className}>
            <div className="flex items-center gap-2">
                <p className="min-w-0 flex-1 truncate text-left text-xs font-semibold text-[var(--text-primary)]">
                    {progressLabel(progress)}
                </p>
                <button
                    onClick={cancelImport}
                    className="shrink-0 text-[11px] font-semibold text-[var(--accent)] hover:underline"
                >
                    Cancel
                </button>
            </div>
            <div
                role="progressbar"
                aria-label="Import progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={pct === null ? undefined : Math.round(pct)}
                className="mt-1.5 h-1 overflow-hidden rounded-full bg-[var(--border)]"
            >
                <div
                    className={`h-full rounded-full bg-[var(--accent)] transition-[width] duration-200 ${
                        pct === null ? "w-1/3 animate-pulse" : ""
                    }`}
                    style={pct === null ? undefined : { width: `${pct}%` }}
                />
            </div>
        </div>
    );
}
