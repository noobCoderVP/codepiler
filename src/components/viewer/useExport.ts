"use client";

import { useState } from "react";
import { FORMAT_EXTENSIONS, ViewerFormat } from "@/lib/viewer-formatters";

export type CopyState = "idle" | "copied" | "failed";

type Options = {
    /** The prompt in the format shown on screen. */
    content: string;
    /** Builds the prompt in another format, for downloads. */
    contentFor: (format: ViewerFormat) => string;
    repoName: string | null;
    onExported: () => void;
};

/** Copy and download for the prompt, shared by the composer and keyboard shortcuts. */
export function useExport({ content, contentFor, repoName, onExported }: Options) {
    const [copyState, setCopyState] = useState<CopyState>("idle");

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(content);
            setCopyState("copied");
            onExported();
        } catch {
            setCopyState("failed");
        }
        window.setTimeout(() => setCopyState("idle"), 1800);
    };

    const download = (format: ViewerFormat) => {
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
        onExported();
    };

    return { copy, download, copyState };
}
