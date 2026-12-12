"use client";

import { useEffect, useMemo, useRef } from "react";
import Editor, { OnMount } from "@monaco-editor/react";
import type * as Monaco from "monaco-editor";
import { trackStatus, useEditorTheme } from "@/lib/monaco-setup";
import { PROMPT_LANGUAGES } from "@/lib/prompt-languages";
import { ViewerFormat } from "@/lib/viewer-formatters";
import { EditorLoading } from "./FileEditor";
import { bindWorkspaceKeys } from "./editor-keys";

type Props = {
    value: string;
    format: ViewerFormat;
    fontSize: number;
    wordWrap: boolean;
    activeLine: number;
};

/** The combined prompt, read-only, with each file's code highlighted in its own language. */
export default function ViewerEditor({ value, format, fontSize, wordWrap, activeLine }: Props) {
    const { theme, beforeMount } = useEditorTheme();
    const editorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
    const monacoRef = useRef<typeof Monaco | null>(null);
    const decorationsRef = useRef<string[]>([]);
    const untrack = useRef<(() => void) | null>(null);
    useEffect(() => () => untrack.current?.(), []);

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
        monacoRef.current = monaco;
        decorationsRef.current = [];
        showActiveLine(editor, activeLineRef.current);

        untrack.current?.();
        untrack.current = trackStatus(editor, monaco, "prompt").stop;
        bindWorkspaceKeys(editor, monaco);
    };

    useEffect(() => {
        if (editorRef.current) showActiveLine(editorRef.current, activeLine);
    }, [activeLine, format, value]);

    const options = useMemo<Monaco.editor.IStandaloneEditorConstructionOptions>(
        () => ({
            readOnly: true,
            // follows its container's size, e.g. after a hidden tab is shown again
            automaticLayout: true,
            fontSize,
            minimap: { enabled: false },
            wordWrap: wordWrap ? "on" : "off",
            scrollBeyondLastLine: false,
            padding: { top: 20, bottom: 20 },
            lineNumbersMinChars: 3,
            smoothScrolling: true,
            renderLineHighlight: "line",
            cursorStyle: "line-thin",
            fixedOverflowWidgets: true,
            dropIntoEditor: { enabled: false }
        }),
        [fontSize, wordWrap]
    );

    return (
        <Editor
            key={format}
            height="100%"
            language={PROMPT_LANGUAGES[format]}
            value={value}
            theme={theme}
            beforeMount={beforeMount}
            onMount={handleMount}
            options={options}
            loading={<EditorLoading />}
        />
    );
}
