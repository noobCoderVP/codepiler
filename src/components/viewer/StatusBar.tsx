"use client";

import { Eye, FileStack } from "lucide-react";
import { useViewerStore } from "@/store/viewer-store";
import { formatTokenCount } from "@/lib/token-utils";

type Props = {
    /** The file shown on its own, or null while the combined prompt is shown. */
    previewPath: string | null;
    files: number;
    /** Tokens of the file or prompt on screen; null while still counting. */
    tokens: number | null;
};

const itemClass = "whitespace-nowrap px-2";

/** An editor-style bar along the bottom: what is open on the left, the cursor and file details on the right. */
export default function StatusBar({ previewPath, files, tokens }: Props) {
    const status = useViewerStore((s) => s.editorStatus);

    return (
        <div
            role="status"
            className="hidden h-6 shrink-0 items-center border-t border-[var(--border)] bg-[var(--surface-muted)] px-2 text-[11px] text-[var(--text-secondary)] md:flex"
        >
            <span className={`flex min-w-0 items-center gap-1.5 ${itemClass}`}>
                {previewPath ? (
                    <>
                        <Eye size={12} className="shrink-0" />
                        <span className="truncate">{previewPath}</span>
                        <span className="text-[var(--warning)]">· Not in prompt</span>
                    </>
                ) : (
                    <>
                        <FileStack size={12} className="shrink-0" />
                        Prompt · {files} file{files === 1 ? "" : "s"}
                    </>
                )}
            </span>

            <span className="ml-auto flex items-center tabular-nums">
                {status && (
                    <>
                        <span className={itemClass}>
                            Ln {status.line}, Col {status.column}
                        </span>
                        <span className={itemClass}>{status.indent}</span>
                        <span className={itemClass}>{status.eol}</span>
                        <span className={itemClass}>{status.language}</span>
                    </>
                )}
                {tokens !== null && (
                    <span className={itemClass}>{formatTokenCount(tokens)} tokens</span>
                )}
            </span>
        </div>
    );
}
