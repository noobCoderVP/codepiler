"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { useRepoStore } from "@/store/repo-store";

/** The page's colours, read from its CSS variables, so the preview follows the theme. */
function previewStyle() {
    const css = getComputedStyle(document.documentElement);
    const color = (name: string) => css.getPropertyValue(name).trim();
    return `
        body { margin: 0; padding: 16px 24px; font: 14px/1.6 system-ui, sans-serif;
            color: ${color("--text-primary")}; background: ${color("--surface")}; }
        a { color: ${color("--accent")}; }
        h1, h2 { border-bottom: 1px solid ${color("--border")}; padding-bottom: 0.3em; }
        code, pre { font: 12.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
            background: ${color("--surface-muted")}; border-radius: 4px; }
        code { padding: 0.15em 0.35em; }
        pre { padding: 12px; overflow: auto; }
        pre code { padding: 0; background: none; }
        blockquote { margin: 0; padding: 0 1em; color: ${color("--text-secondary")};
            border-left: 3px solid ${color("--border-strong")}; }
        table { border-collapse: collapse; }
        th, td { border: 1px solid ${color("--border")}; padding: 4px 10px; }
        img { max-width: 100%; }
        hr { border: 0; border-top: 1px solid ${color("--border")}; }
    `;
}

/**
 * A Markdown file rendered, updating as the file is edited. Files can hold any HTML,
 * <script> included, so it is shown in a sandboxed frame that may not run scripts; links open
 * in a new browser tab. Images and links relative to the project can't load: its files live
 * only in this page.
 */
export default function MarkdownPreview({ path }: { path: string }) {
    const content = useRepoStore((s) => s.files.find((f) => f.path === path)?.content);
    const { resolvedTheme } = useTheme();
    const [html, setHtml] = useState<string | null>(null);

    useEffect(() => {
        if (content === undefined) return;
        let cancelled = false;
        // edits reach the project after a short pause, so this needs no debounce of its own;
        // the frame waits for the page to have the new theme's class, as the editors do
        const frame = window.requestAnimationFrame(async () => {
            const { marked } = await import("marked");
            const body = await marked.parse(content);
            if (cancelled) return;
            setHtml(
                `<!DOCTYPE html><html><head><meta charset="utf-8"><base target="_blank">` +
                    `<style>${previewStyle()}</style></head><body>${body}</body></html>`
            );
        });
        return () => {
            cancelled = true;
            window.cancelAnimationFrame(frame);
        };
    }, [content, resolvedTheme]);

    if (content === undefined) return null;
    if (html === null) {
        return <p className="p-6 text-xs text-[var(--text-secondary)]">Rendering the preview…</p>;
    }
    return (
        <iframe
            title={`Preview of ${path}`}
            // no allow-scripts and no allow-same-origin: nothing in the file can run or reach the app
            sandbox="allow-popups allow-popups-to-escape-sandbox"
            srcDoc={html}
            className="min-h-0 w-full flex-1 border-0 bg-[var(--surface)]"
        />
    );
}
