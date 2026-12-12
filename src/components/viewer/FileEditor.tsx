"use client";

import { createElement, useCallback, useEffect, useMemo, useRef } from "react";
import Editor, { OnMount } from "@monaco-editor/react";
import type * as Monaco from "monaco-editor";
import { Check, ChevronRight, Plus, RotateCcw } from "lucide-react";
import { getFileIcon } from "@/lib/file-icons";
import {
    fileUri,
    languageForPath,
    pathFromUri,
    trackStatus,
    useEditorTheme
} from "@/lib/monaco-setup";
import { formatTokenCount } from "@/lib/token-utils";
import { editFile, flushEdits, showPrompt, useEditorStore } from "@/store/editor-store";
import { useRepoStore } from "@/store/repo-store";
import { useSelectionStore } from "@/store/selection-store";
import { useUiStore } from "@/store/ui-store";
import FontSizeControls from "./FontSizeControls";
import { bindWorkspaceKeys } from "./editor-keys";

/** Files this large (in characters) open without the minimap and other costly extras. */
const LARGE_FILE = 500_000;

/**
 * An open file, editable. Each file keeps its own model, so undo history, cursor and scroll
 * survive switching tabs; edits go to the project (and so the prompt) after a short pause.
 */
export default function FileEditor({ path }: { path: string }) {
    const file = useRepoStore((s) => s.files.find((f) => f.path === path));
    const tokens = useRepoStore((s) => s.tokenMap[path]);
    const original = useEditorStore((s) => s.originals[path]);
    const inPrompt = useSelectionStore((s) => s.selected.has(path));
    const toggle = useSelectionStore((s) => s.toggle);

    const fontSize = useUiStore((s) => s.fontSize);
    const wordWrap = useUiStore((s) => s.wordWrap);
    const minimap = useUiStore((s) => s.minimap);
    const { theme, beforeMount } = useEditorTheme();

    const editorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
    const untrack = useRef<(() => void) | null>(null);
    useEffect(() => () => untrack.current?.(), []);

    // the model's path, not the prop, so an edit is never filed under a tab switched to since
    const onChange = useCallback(() => {
        const model = editorRef.current?.getModel();
        if (model) editFile(pathFromUri(model.uri), model.getValue());
    }, []);

    const handleMount: OnMount = (editor, monaco) => {
        editorRef.current = editor;
        untrack.current = trackStatus(editor, monaco, "file");
        bindWorkspaceKeys(editor, monaco);
    };

    const content = file?.content ?? "";
    const large = content.length > LARGE_FILE;
    const options = useMemo<Monaco.editor.IStandaloneEditorConstructionOptions>(
        () => ({
            automaticLayout: true,
            fontSize,
            wordWrap: wordWrap ? "on" : "off",
            minimap: { enabled: minimap && !large },
            stickyScroll: { enabled: !large },
            bracketPairColorization: { enabled: true },
            guides: { bracketPairs: "active", indentation: true },
            renderWhitespace: "selection",
            scrollBeyondLastLine: false,
            smoothScrolling: true,
            padding: { top: 8, bottom: 8 },
            lineNumbersMinChars: 3,
            // menus and hovers may overflow the editor's box instead of being clipped by it
            fixedOverflowWidgets: true
        }),
        [fontSize, wordWrap, minimap, large]
    );

    // Revert is an edit like any other, so Ctrl+Z brings the changes back
    const revert = () => {
        const editor = editorRef.current;
        const model = editor?.getModel();
        if (!editor || !model || original === undefined) return;

        editor.pushUndoStop();
        editor.executeEdits("revert", [{ range: model.getFullModelRange(), text: original }]);
        editor.pushUndoStop();
        flushEdits();
    };

    if (!file) return null;

    const setFontSize = (size: number) => useUiStore.setState({ fontSize: size });
    const segments = path.split("/");

    return (
        <div className="flex h-full flex-col">
            <div className="flex min-h-8 shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs">
                <nav
                    aria-label="File path"
                    className="flex min-w-0 flex-1 items-center gap-0.5 text-[var(--text-secondary)]"
                >
                    {segments.map((segment, index) => {
                        const last = index === segments.length - 1;
                        return (
                            <span
                                key={index}
                                className={`flex items-center gap-0.5 ${last ? "min-w-0" : "shrink-0 max-md:hidden"}`}
                            >
                                {last ? (
                                    <span className="flex min-w-0 items-center gap-1 font-medium text-[var(--text-primary)]">
                                        {createElement(getFileIcon(segment), {
                                            size: 13,
                                            className: "shrink-0"
                                        })}
                                        <span className="truncate">{segment}</span>
                                    </span>
                                ) : (
                                    <>
                                        {segment}
                                        <ChevronRight size={12} className="opacity-60" />
                                    </>
                                )}
                            </span>
                        );
                    })}
                </nav>

                {original !== undefined && (
                    <span className="flex items-center gap-2">
                        <span className="rounded-full bg-[var(--surface-muted)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                            Edited
                        </span>
                        <button
                            onClick={revert}
                            title="Undo all your changes to this file (Ctrl+Z brings them back)"
                            className="flex items-center gap-1 font-semibold text-[var(--accent)] hover:underline"
                        >
                            <RotateCcw size={12} />
                            Revert
                        </button>
                    </span>
                )}

                {tokens !== undefined && (
                    <span className="tabular-nums text-[var(--text-secondary)]">
                        {formatTokenCount(tokens)} tokens
                    </span>
                )}

                {inPrompt ? (
                    <span className="flex items-center gap-2">
                        <button
                            onClick={() => showPrompt(path)}
                            title="Show this file inside the combined prompt"
                            className="flex items-center gap-1 font-semibold text-[var(--success)] hover:underline"
                        >
                            <Check size={12} />
                            In prompt
                        </button>
                        <button
                            onClick={() => toggle(path)}
                            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
                        >
                            Remove
                        </button>
                    </span>
                ) : (
                    <button onClick={() => toggle(path)} className="btn btn-primary btn-sm">
                        <Plus size={12} />
                        Add to prompt
                    </button>
                )}
            </div>

            <div className="relative min-h-0 flex-1">
                {/* phones have pinch-zoom, and there the control would cover the code */}
                <div className="absolute right-20 top-2 z-10 hidden md:block">
                    <FontSizeControls fontSize={fontSize} setFontSize={setFontSize} />
                </div>
                <Editor
                    height="100%"
                    path={fileUri(path)}
                    defaultValue={content}
                    language={languageForPath(path, content)}
                    theme={theme}
                    beforeMount={beforeMount}
                    onMount={handleMount}
                    onChange={onChange}
                    options={options}
                    loading={<EditorLoading />}
                />
            </div>
        </div>
    );
}

export function EditorLoading() {
    return <p className="p-6 text-xs text-[var(--text-secondary)]">Loading the editor…</p>;
}
