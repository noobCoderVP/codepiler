import { AlertTriangle } from "lucide-react";

/** Shown in place of the editor when its code couldn't be downloaded. */
export default function EditorUnavailable() {
    return (
        <div
            role="alert"
            className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center"
        >
            <AlertTriangle className="h-7 w-7 text-[var(--warning)]" />
            <p className="text-sm font-semibold text-[var(--text-primary)]">
                The editor couldn&apos;t load
            </p>
            <p className="max-w-sm text-xs text-[var(--text-secondary)]">
                It is downloaded from cdn.jsdelivr.net. Check your connection, or allow that site in
                your content blocker, then reload the page. Copy and download still work.
            </p>
            <button onClick={() => window.location.reload()} className="btn btn-secondary mt-1">
                Reload
            </button>
        </div>
    );
}
