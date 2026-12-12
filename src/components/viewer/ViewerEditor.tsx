"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "next-themes";
import Editor, { BeforeMount, OnMount } from "@monaco-editor/react";
import type * as Monaco from "monaco-editor";
import { ViewerFormat } from "@/lib/viewer-formatters";
import { useViewerStore } from "@/store/viewer-store";

/** Publishes the editor's cursor, language, line endings and indentation for the status bar. */
function reportStatus(editor: Monaco.editor.IStandaloneCodeEditor, monaco: typeof Monaco) {
    const model = editor.getModel();
    const position = editor.getPosition();
    if (!model || !position) return;

    const id = model.getLanguageId();
    const language = monaco.languages.getLanguages().find((lang) => lang.id === id);
    const { insertSpaces, tabSize } = model.getOptions();

    useViewerStore.setState({
        editorStatus: {
            line: position.lineNumber,
            column: position.column,
            language: language?.aliases?.[0] ?? id,
            eol: model.getEOL() === "\r\n" ? "CRLF" : "LF",
            indent: insertSpaces ? `Spaces: ${tabSize}` : `Tab size: ${tabSize}`
        }
    });
}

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

    /** Scrolls to the active file's first line and marks it. */
    const showActiveLine = (editor: Monaco.editor.IStandaloneCodeEditor, line: number) => {
        const lineNumber = Math.max(line, 1);

        editor.revealLineNearTop(lineNumber);
        editor.setScrollTop(Math.max(editor.getTopForLineNumber(lineNumber) - 20, 0));
        editor.setPosition({ lineNumber, column: 1 });

        const monaco = monacoRef.current;
        if (editor.getModel() && monaco) {
            decorationsRef.current = editor.deltaDecorations(decorationsRef.current, [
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
    };

    // the latest line, for an editor that finishes mounting after the effect below has run
    const activeLineRef = useRef(activeLine);
    useEffect(() => {
        activeLineRef.current = activeLine;
    });

    // A format change creates a new editor (key={format}). It mounts after the effect below
    // has already run against the old one, so the new editor shows the active line itself.
    const handleMount: OnMount = (editor, monaco) => {
        editorRef.current = editor;
        decorationsRef.current = [];
        showActiveLine(editor, activeLineRef.current);

        const report = () => reportStatus(editor, monaco);
        report();
        editor.onDidChangeCursorPosition(report);
        editor.onDidChangeModelContent(report);
        editor.onDidChangeModelLanguage(report);
    };

    // the status bar shows nothing once no editor is showing
    useEffect(() => () => useViewerStore.setState({ editorStatus: null }), []);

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
        if (editorRef.current) showActiveLine(editorRef.current, activeLine);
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
