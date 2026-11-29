"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "next-themes";
import Editor, { BeforeMount, OnMount } from "@monaco-editor/react";
import type * as Monaco from "monaco-editor";
import { ViewerFormat } from "@/lib/viewer-formatters";

type Props = {
    value: string;
    format: ViewerFormat;
    /** Overrides the language derived from `format` (used for single-file previews). */
    language?: string;
    fontSize: number;
    activeLine: number;
};

function getLanguage(format: ViewerFormat) {
    switch (format) {
        case "json":
            return "json";
        case "xml":
            return "xml";
        case "markdown":
            return "markdown";
        default:
            return "plaintext";
    }
}

const themeName = (dark: boolean) => (dark ? "codepiler-dark" : "codepiler-light");

/**
 * Defines the editor theme from the site's CSS color tokens, so the editor matches the
 * panels around it instead of using Monaco's own greys. Monaco only accepts hex colors.
 */
function defineTheme(monaco: typeof Monaco, dark: boolean) {
    const css = getComputedStyle(document.documentElement);
    const hex = (name: string) => {
        const value = css.getPropertyValue(name).trim();
        return /^#[0-9a-f]{6}$/i.test(value) ? value : undefined;
    };
    const colors: Record<string, string | undefined> = {
        "editor.background": hex("--surface"),
        "editorGutter.background": hex("--surface"),
        "editorLineNumber.foreground": hex("--text-secondary"),
        "editorLineNumber.activeForeground": hex("--text-primary"),
        "editor.selectionBackground": hex("--accent") && `${hex("--accent")}40`,
        "scrollbarSlider.background": hex("--border") && `${hex("--border")}aa`
    };

    monaco.editor.defineTheme(themeName(dark), {
        base: dark ? "vs-dark" : "vs",
        inherit: true,
        rules: [],
        colors: Object.fromEntries(
            Object.entries(colors).filter((entry): entry is [string, string] => !!entry[1])
        )
    });
}

export default function ViewerEditor({ value, format, language, fontSize, activeLine }: Props) {
    const { resolvedTheme } = useTheme();
    const dark = resolvedTheme === "dark";
    const editorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
    const monacoRef = useRef<typeof Monaco | null>(null);
    const decorationsRef = useRef<string[]>([]);

    // Both names must exist before the editor is created; the other theme's colors can only
    // be read once the page has switched to it, so it starts as a placeholder.
    const handleBeforeMount: BeforeMount = (monaco) => {
        monacoRef.current = monaco;
        defineTheme(monaco, dark);
        monaco.editor.defineTheme(themeName(!dark), {
            base: dark ? "vs" : "vs-dark",
            inherit: true,
            rules: [],
            colors: {}
        });
    };

    const handleMount: OnMount = (editor) => {
        editorRef.current = editor;
    };

    // After a theme switch, re-read the tokens once the page has the new theme's class.
    useEffect(() => {
        const monaco = monacoRef.current;
        if (!monaco) return;

        const frame = window.requestAnimationFrame(() => {
            defineTheme(monaco, dark);
            monaco.editor.setTheme(themeName(dark));
        });
        return () => window.cancelAnimationFrame(frame);
    }, [dark]);

    useEffect(() => {
        if (!editorRef.current) return;
        const lineNumber = Math.max(activeLine, 1);

        editorRef.current.revealLineNearTop(lineNumber);
        editorRef.current.setScrollTop(
            Math.max(editorRef.current.getTopForLineNumber(lineNumber) - 20, 0)
        );
        editorRef.current.setPosition({ lineNumber, column: 1 });

        const model = editorRef.current.getModel();
        const monaco = monacoRef.current;

        if (model && monaco) {
            decorationsRef.current = editorRef.current.deltaDecorations(decorationsRef.current, [
                {
                    range: new monaco.Range(lineNumber, 1, lineNumber, 1),
                    options: {
                        isWholeLine: true,
                        className: "codepiler-active-line",
                        linesDecorationsClassName: "codepiler-active-gutter"
                    }
                }
            ]);
        }
    }, [activeLine, format, value]);

    return (
        <Editor
            key={format}
            height="100%"
            language={language ?? getLanguage(format)}
            value={value}
            theme={themeName(dark)}
            beforeMount={handleBeforeMount}
            onMount={handleMount}
            options={{
                readOnly: true,
                // follows its container's size, e.g. after a hidden phone tab is shown again
                automaticLayout: true,
                fontSize: fontSize ?? 14,
                minimap: { enabled: false },
                wordWrap: "on",
                scrollBeyondLastLine: false,
                padding: {
                    top: 20,
                    bottom: 20
                },
                lineNumbersMinChars: 3,
                smoothScrolling: true,
                renderLineHighlight: "line",
                cursorStyle: "line-thin"
            }}
        />
    );
}
