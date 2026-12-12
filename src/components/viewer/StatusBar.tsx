"use client";

import { FileStack, Pencil } from "lucide-react";
import { useViewerStore } from "@/store/viewer-store";
import { toggleMinimap, toggleWordWrap, useUiStore } from "@/store/ui-store";
import { formatTokenCount } from "@/lib/token-utils";
import DependencyStatus from "@/components/deps/DependencyStatus";
import EditorSettingsMenu from "./EditorSettingsMenu";

type Props = {
    /** The open file shown, or null while the Prompt tab is shown. */
    filePath: string | null;
    inPrompt: boolean;
    edited: boolean;
    files: number;
    /** Tokens of the file or prompt on screen; null while still counting. */
    tokens: number | null;
};

const itemClass = "whitespace-nowrap px-2";
const buttonClass = `${itemClass} rounded transition hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]`;

/** An editor-style bar along the bottom: what is open on the left, the cursor and file details on the right. */
export default function StatusBar({ filePath, inPrompt, edited, files, tokens }: Props) {
    const status = useViewerStore((s) => s.editorStatus[filePath ? "file" : "prompt"]);
    const wordWrap = useUiStore((s) => s.wordWrap);
    const minimap = useUiStore((s) => s.minimap);

    return (
        <div
            role="region"
            aria-label="Status bar"
            data-statusbar
            className="zen-hide hidden h-6 shrink-0 items-center border-t border-[var(--border)] bg-[var(--surface-muted)] px-2 text-[11px] text-[var(--text-secondary)] md:flex"
        >
            <span className={`flex min-w-0 items-center gap-1.5 ${itemClass}`}>
                {filePath ? (
                    <>
                        <span className="truncate">{filePath}</span>
                        {edited && (
                            <span className="flex shrink-0 items-center gap-1">
                                <Pencil size={11} />
                                Edited
                            </span>
                        )}
                        <span
                            className={`shrink-0 ${inPrompt ? "text-[var(--success)]" : "text-[var(--warning)]"}`}
                        >
                            · {inPrompt ? "In prompt" : "Not in prompt"}
                        </span>
                    </>
                ) : (
                    <>
                        <FileStack size={12} className="shrink-0" />
                        Prompt · {files} file{files === 1 ? "" : "s"}
                    </>
                )}
            </span>
            {filePath && <DependencyStatus path={filePath} />}

            <span className="ml-auto flex items-center tabular-nums">
                {status && (
                    <>
                        <span className={itemClass}>
                            Ln {status.line}, Col {status.column}
                            {status.selection && (
                                <span title="The selected text's size">
                                    {" "}
                                    ({status.selection.lines} line
                                    {status.selection.lines === 1 ? "" : "s"} selected
                                    {status.selection.tokens !== null &&
                                        `, ≈ ${formatTokenCount(status.selection.tokens)} tokens`}
                                    )
                                </span>
                            )}
                        </span>
                        <span className={itemClass}>{status.indent}</span>
                        <span className={itemClass}>{status.eol}</span>
                        <span className={itemClass}>{status.language}</span>
                    </>
                )}
                <button
                    onClick={toggleWordWrap}
                    title="Wrap long lines (Alt+Z)"
                    aria-pressed={wordWrap}
                    className={buttonClass}
                >
                    Wrap: {wordWrap ? "On" : "Off"}
                </button>
                {filePath && (
                    <button
                        onClick={toggleMinimap}
                        title="Show a minimap beside the code"
                        aria-pressed={minimap}
                        className={buttonClass}
                    >
                        Minimap: {minimap ? "On" : "Off"}
                    </button>
                )}
                <EditorSettingsMenu className={`${buttonClass} py-1`} />
                {tokens !== null && (
                    <span className={itemClass}>{formatTokenCount(tokens)} tokens</span>
                )}
            </span>
        </div>
    );
}
