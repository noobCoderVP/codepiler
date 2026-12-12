"use client";

import { useEffect, useMemo, useRef } from "react";
import Editor, { OnMount } from "@monaco-editor/react";
import type * as Monaco from "monaco-editor";
import { trackStatus, useEditorTheme } from "@/lib/monaco-setup";
import { PROMPT_LANGUAGES } from "@/lib/prompt-languages";
import { fileAtLine, FileLink } from "@/lib/prompt-links";
import { ViewerFormat } from "@/lib/viewer-formatters";
import { EditorLoading } from "./FileEditor";
import { bindWorkspaceKeys } from "./editor-keys";

type Props = {
    value: string;
    format: ViewerFormat;
    fontSize: number;
    wordWrap: boolean;
    activeLine: number;
    /** Where each file is in the prompt, so clicking its header opens it. */
    links: FileLink[];
    onOpenFile: (path: string, line: number) => void;
};

/** The combined prompt, read-only, with each file's code highlighted in its own language. */
export default function ViewerEditor({
    value,
    format,
    fontSize,
    wordWrap,
    activeLine,
    links,
    onOpenFile
}: Props) {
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

    // the latest values, for an editor that finishes mounting after the effects below have
    // run, and for its event handlers
    const activeLineRef = useRef(activeLine);
    const linksRef = useRef(links);
    const onOpenFileRef = useRef(onOpenFile);
    useEffect(() => {
        activeLineRef.current = activeLine;
        linksRef.current = links;
        onOpenFileRef.current = onOpenFile;
    });

    // file headers look like links
    const linkDecorations = useRef<Monaco.editor.IEditorDecorationsCollection | null>(null);
    const showLinks = () => {
        linkDecorations.current?.set(
            linksRef.current.map((link) => ({
                range: {
                    startLineNumber: link.header,
                    startColumn: 1,
                    endLineNumber: link.header,
                    endColumn: Number.MAX_SAFE_INTEGER
                },
                options: {
                    inlineClassName: "codepiler-file-link",
                    hoverMessage: { value: `Click to open \`${link.path}\`` }
                }
            }))
        );
    };
    useEffect(showLinks, [links, value]);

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

        linkDecorations.current = editor.createDecorationsCollection();
        showLinks();
        openFilesFromPrompt(editor, monaco, linksRef, onOpenFileRef);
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

/**
 * A plain click on a file's header opens the file; F12, or the right-click menu, opens the file
 * under the cursor at the same line.
 */
function openFilesFromPrompt(
    editor: Monaco.editor.IStandaloneCodeEditor,
    monaco: typeof Monaco,
    links: { current: FileLink[] },
    onOpenFile: { current: (path: string, line: number) => void }
) {
    let pressedAt: Monaco.IPosition | null = null;
    editor.onMouseDown((event) => {
        const onText = event.target.type === monaco.editor.MouseTargetType.CONTENT_TEXT;
        pressedAt = onText && event.event.leftButton ? event.target.position : null;
    });
    // on release, and only if the mouse didn't move: a drag selects text instead
    editor.onMouseUp((event) => {
        const position = event.target.position;
        if (
            !pressedAt ||
            !position ||
            !position.equals(pressedAt) ||
            !editor.getSelection()?.isEmpty()
        )
            return;
        const link = links.current.find((l) => l.header === position.lineNumber);
        if (link) onOpenFile.current(link.path, link.firstLine);
    });

    editor.addAction({
        id: "codepiler.openFileAtLine",
        label: "Open This File at This Line",
        keybindings: [monaco.KeyCode.F12],
        contextMenuGroupId: "navigation",
        contextMenuOrder: 0,
        run: () => {
            const line = editor.getPosition()?.lineNumber;
            const target = line ? fileAtLine(links.current, line) : null;
            if (target) onOpenFile.current(target.path, target.line);
        }
    });
}
