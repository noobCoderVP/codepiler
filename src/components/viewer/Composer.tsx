"use client";

import { AlertCircle, Check, ChevronDown, Copy, Download } from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { FORMAT_EXTENSIONS, ViewerFormat } from "@/lib/viewer-formatters";
import type { CopyState } from "./useExport";

export const QUESTION_INPUT_ID = "codepiler-question";

/** Moves the cursor into the question box, e.g. from the steps bar. */
export function focusQuestion() {
    document.getElementById(QUESTION_INPUT_ID)?.focus();
}

const DOWNLOAD_FORMATS: { format: ViewerFormat; label: string }[] = [
    { format: "text", label: "Text" },
    { format: "markdown", label: "Markdown" },
    { format: "xml", label: "XML" },
    { format: "json", label: "JSON" }
];

type Props = {
    question: string;
    presetLabel: string | null;
    onQuestionChange: (value: string) => void;
    onOpenPresets: () => void;
    disabled: boolean;
    copyState: CopyState;
    onCopy: () => void;
    onDownload: (format: ViewerFormat) => void;
};

/**
 * The question and the Copy button sit together at the bottom of the prompt, like a chat
 * box and its send button.
 */
export default function Composer({
    question,
    presetLabel,
    onQuestionChange,
    onOpenPresets,
    disabled,
    copyState,
    onCopy,
    onDownload
}: Props) {
    return (
        <div
            data-tour="question"
            className="border-t border-[var(--border)] bg-[var(--surface)] px-4 pb-3 pt-2"
        >
            <div className="mb-1.5 flex items-center gap-2">
                <label
                    htmlFor={QUESTION_INPUT_ID}
                    className="text-xs font-semibold text-[var(--text-primary)]"
                >
                    Your question
                </label>
                {presetLabel && question.trim() && (
                    <span className="flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent)]">
                        <Check size={9} />
                        {presetLabel}
                    </span>
                )}
                <button
                    onClick={onOpenPresets}
                    className="ml-auto text-[11px] font-semibold text-[var(--accent)] hover:underline"
                >
                    Task presets
                </button>
            </div>

            {/* side by side from small tablets up; stacked with a full-width Copy on phones */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <textarea
                    id={QUESTION_INPUT_ID}
                    rows={2}
                    value={question}
                    onChange={(e) => onQuestionChange(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !disabled) {
                            e.preventDefault();
                            onCopy();
                        }
                    }}
                    placeholder="What do you want to ask about these files? It goes after the code."
                    // grows with the text up to about six lines where the browser supports it
                    className="input max-h-40 min-h-[3.25rem] w-full flex-1 resize-none px-3 py-2 text-sm leading-relaxed [field-sizing:content]"
                />

                <div data-tour="export" className="flex shrink-0 max-sm:w-full">
                    <button
                        onClick={onCopy}
                        disabled={disabled}
                        title="Copy the full prompt (Ctrl+Enter), then paste it into ChatGPT, Claude or Gemini"
                        className={`btn btn-primary btn-lg rounded-r-none max-sm:flex-1 ${
                            copyState === "failed"
                                ? "bg-[var(--danger)]"
                                : copyState === "copied"
                                  ? "bg-[var(--success)]"
                                  : ""
                        }`}
                    >
                        {copyState === "copied" ? (
                            <Check size={15} />
                        ) : copyState === "failed" ? (
                            <AlertCircle size={15} />
                        ) : (
                            <Copy size={15} />
                        )}
                        {copyState === "copied"
                            ? "Copied!"
                            : copyState === "failed"
                              ? "Copy blocked"
                              : "Copy prompt"}
                    </button>

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button
                                disabled={disabled}
                                aria-label="Download the prompt"
                                title="Download the prompt as a file"
                                className="btn btn-primary btn-lg rounded-l-none border-l border-l-white/25 px-2"
                            >
                                <ChevronDown size={15} />
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Download as</DropdownMenuLabel>
                            {DOWNLOAD_FORMATS.map(({ format, label }) => (
                                <DropdownMenuItem key={format} onSelect={() => onDownload(format)}>
                                    <span className="flex items-center gap-2">
                                        <Download size={12} className="opacity-60" />
                                        {label} (.{FORMAT_EXTENSIONS[format]})
                                    </span>
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </div>

            <p className="mt-1 hidden text-[11px] text-[var(--text-secondary)] sm:block">
                Ctrl+Enter copies the prompt.
            </p>
        </div>
    );
}
