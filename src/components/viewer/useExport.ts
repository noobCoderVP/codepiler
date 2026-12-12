"use client";

import { useState } from "react";
import { FORMAT_EXTENSIONS, ViewerFormat } from "@/lib/viewer-formatters";
import { toast } from "@/store/toast-store";
import { countTokensBatch } from "@/lib/token-count";
import { flushEdits } from "@/store/editor-store";

// Where people paste the prompt; opened in a new tab from the "copied" message.
const CHAT_APPS = [
    { label: "ChatGPT", href: "https://chatgpt.com/" },
    { label: "Claude", href: "https://claude.ai/new" },
    { label: "Gemini", href: "https://gemini.google.com/app" }
];

export type CopyState = "idle" | "copied" | "failed";

/**
 * Dispatched on window to copy the prompt, by the code editor: it keeps Ctrl+Enter for
 * itself, so the page-wide shortcut never sees it there.
 */
export const COPY_PROMPT_EVENT = "codepiler:copy-prompt";

type Options = {
    /** Builds the prompt in the format shown on screen, at the moment it is exported. */
    content: () => string;
    /** Builds the prompt in another format, for downloads. */
    contentFor: (format: ViewerFormat) => string;
    repoName: string | null;
    /** Called with the prompt in the on-screen format once it has been copied or downloaded. */
    onExported: (content: string) => void;
};

/** Copy and download for the prompt, shared by the composer and keyboard shortcuts. */
export function useExport({ content, contentFor, repoName, onExported }: Options) {
    const [copyState, setCopyState] = useState<CopyState>("idle");

    const copy = async () => {
        // the last keystrokes in the editor may still be waiting to reach the prompt
        flushEdits();
        const text = content();
        try {
            await navigator.clipboard.writeText(text);
            setCopyState("copied");
            onExported(text);
            // counted from the copied text: the on-screen total may still be catching up
            const [tokens] = await countTokensBatch([text]);
            toast({
                key: "copy",
                title: "Prompt copied",
                description: `≈ ${tokens.toLocaleString()} tokens. Paste it into your AI chat:`,
                actions: CHAT_APPS
            });
        } catch {
            setCopyState("failed");
            toast({
                key: "copy",
                tone: "error",
                title: "Couldn't copy to the clipboard",
                description:
                    "Your browser blocked it. Use the arrow next to Copy to download the prompt instead."
            });
        }
        window.setTimeout(() => setCopyState("idle"), 1800);
    };

    const download = (format: ViewerFormat) => {
        flushEdits();
        const ts = new Date().toISOString().replace(/T/, "_").replace(/:/g, "-").split(".")[0];
        const name = `${repoName ?? "repo"}_${ts}.${FORMAT_EXTENSIONS[format]}`;
        const blob = new Blob([contentFor(format)], { type: "text/plain" });
        const url = URL.createObjectURL(blob);

        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = name;
        anchor.click();

        // revoking synchronously can cancel the download in some browsers
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        onExported(content());
    };

    return { copy, download, copyState };
}
