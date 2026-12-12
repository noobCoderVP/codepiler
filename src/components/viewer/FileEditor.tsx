"use client";

import { createElement, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Editor, { OnMount } from "@monaco-editor/react";
import type * as Monaco from "monaco-editor";
import {
    Check,
    ChevronRight,
    Columns2,
    Eye,
    GitCompareArrows,
    Plus,
    RotateCcw
} from "lucide-react";
import type { GroupId } from "@/lib/editor-groups";
import { getFileIcon } from "@/lib/file-icons";
import {
    applyTabSize,
    fileUri,
    languageForPath,
    pathFromUri,
    trackStatus,
    useEditorTheme
} from "@/lib/monaco-setup";
import { describeLines, selectionLines } from "@/lib/line-range";
import { isMarkdown } from "@/lib/tabs";
import { formatTokenCount } from "@/lib/token-utils";
import { rememberViewState, takeRestoredViewState } from "@/lib/view-states";
import { revealInTree } from "@/components/repo/RepoTree";
import {
    clearPendingReveal,
    editFile,
    flushEdits,
    openChanges,
    openMarkdownPreview,
    showPrompt,
    splitRight,
    useEditorStore
} from "@/store/editor-store";
import { toast } from "@/store/toast-store";
import { useRepoStore } from "@/store/repo-store";
import { useSelectionStore } from "@/store/selection-store";
import { useUiStore } from "@/store/ui-store";
import FontSizeControls from "./FontSizeControls";
import { bindWorkspaceKeys } from "./editor-keys";
import { copyForPrompt } from "./copy-for-prompt";

/** Files this large (in characters) open without the minimap and other costly extras. */
const LARGE_FILE = 500_000;

/**
 * An open file, editable. Each file keeps its own model, so undo history, cursor and scroll
 * survive switching tabs; edits go to the project (and so the prompt) after a short pause.
 * Editors in both groups showing one file share its model, so they stay in step.
 */
export default function FileEditor({ path, group }: { path: string; group: GroupId }) {
    const file = useRepoStore((s) => s.files.find((f) => f.path === path));
    const tokens = useRepoStore((s) => s.tokenMap[path]);
    const original = useEditorStore((s) => s.originals[path]);
    const inPrompt = useSelectionStore((s) => s.selected.has(path));
    const range = useSelectionStore((s) => s.ranges[path]);
    const toggle = useSelectionStore((s) => s.toggle);
    const clearRange = useSelectionStore((s) => s.clearRange);

    const fontSize = useUiStore((s) => s.fontSize);
    const wordWrap = useUiStore((s) => s.wordWrap);
    const minimap = useUiStore((s) => s.minimap);
    const lineNumbers = useUiStore((s) => s.lineNumbers);
    const whitespace = useUiStore((s) => s.whitespace);
    const tabSize = useUiStore((s) => s.tabSize);
    const { theme, beforeMount } = useEditorTheme();

    const editorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
    const [editor, setEditor] = useState<Monaco.editor.IStandaloneCodeEditor | null>(null);
    const decorations = useRef<Monaco.editor.IEditorDecorationsCollection | null>(null);
    const status = useRef<ReturnType<typeof trackStatus> | null>(null);
    useEffect(() => () => status.current?.stop(), []);

    // only the active group's editor shows its cursor and language in the status bar
    const activeGroup = useEditorStore((s) => s.activeGroup === group);
    const singleGroup = useEditorStore((s) => s.groups.length === 1);
    useEffect(() => {
        if (activeGroup) status.current?.report();
    }, [activeGroup]);

    // the model's path, not the prop, so an edit is never filed under a tab switched to since
    const onChange = useCallback(() => {
        const model = editorRef.current?.getModel();
        if (model) editFile(pathFromUri(model.uri), model.getValue());
    }, []);

    // the lines of this file that are in the prompt, marked in the gutter
    useEffect(() => {
        decorations.current?.set(
            range
                ? [
                      {
                          range: {
                              startLineNumber: range.start,
                              startColumn: 1,
                              endLineNumber: range.end,
                              endColumn: 1
                          },
                          options: {
                              isWholeLine: true,
                              linesDecorationsClassName: "codepiler-in-prompt-gutter"
                          }
                      }
                  ]
                : []
        );
    }, [range, path, editor]);

    // the indent width from the editor settings, for each file shown
    useEffect(() => {
        const model = editor?.getModel();
        if (model) applyTabSize(model, tabSize);
    }, [editor, path, tabSize]);

    // a place asked for by openFileAt, e.g. a click in the prompt or a search result
    const pendingReveal = useEditorStore((s) => s.pendingReveal);
    useEffect(() => {
        if (!editor || !pendingReveal || pendingReveal.path !== path || !activeGroup) return;
        const model = editor.getModel();
        if (!model || pathFromUri(model.uri) !== path) return;

        const line = Math.min(Math.max(1, pendingReveal.line), model.getLineCount());
        const column = Math.max(1, pendingReveal.column);
        const target = {
            startLineNumber: line,
            startColumn: column,
            endLineNumber: line,
            endColumn: column + pendingReveal.length
        };
        editor.setSelection(target);
        editor.revealRangeInCenter(target);
        editor.focus();
        clearPendingReveal();
    }, [editor, pendingReveal, path, activeGroup]);

    const handleMount: OnMount = (editor, monaco) => {
        editorRef.current = editor;
        decorations.current = editor.createDecorationsCollection();
        setEditor(editor);
        status.current = trackStatus(
            editor,
            monaco,
            "file",
            () => useEditorStore.getState().activeGroup === group
        );
        bindWorkspaceKeys(editor, monaco);
        // only in Markdown files, so elsewhere the key still pastes as plain text
        editor.addCommand(
            monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.KeyV,
            () => {
                const model = editor.getModel();
                if (model) openMarkdownPreview(pathFromUri(model.uri));
            },
            "editorLangId == markdown"
        );
        keepViewState(editor);
        addPromptActions(editor);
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
            renderWhitespace: whitespace,
            lineNumbers,
            scrollBeyondLastLine: false,
            smoothScrolling: true,
            padding: { top: 8, bottom: 8 },
            lineNumbersMinChars: 3,
            // menus and hovers may overflow the editor's box instead of being clipped by it
            fixedOverflowWidgets: true,
            // files and tabs dropped on the editor open in its group instead of being typed in
            dropIntoEditor: { enabled: false }
        }),
        [fontSize, wordWrap, minimap, large, whitespace, lineNumbers]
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
                                        <button
                                            onClick={() => revealInTree(path)}
                                            title="Show in the file tree"
                                            className="truncate hover:underline"
                                        >
                                            {segment}
                                        </button>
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
                        <button
                            onClick={() => openChanges(path)}
                            title="See your changes next to the file as it was imported"
                            className="flex items-center gap-1 font-semibold text-[var(--accent)] hover:underline"
                        >
                            <GitCompareArrows size={12} />
                            Changes
                        </button>
                    </span>
                )}

                {tokens !== undefined && (
                    <span className="tabular-nums text-[var(--text-secondary)]">
                        {formatTokenCount(tokens)} tokens
                    </span>
                )}

                {singleGroup && (
                    <button
                        onClick={() => splitRight(path)}
                        aria-label="Open to the side"
                        title={"Open to the side (Ctrl+\\)"}
                        className="btn btn-ghost btn-icon h-6 w-6 max-md:hidden"
                    >
                        <Columns2 size={13} />
                    </button>
                )}

                {isMarkdown(path) && (
                    <button
                        onClick={() => openMarkdownPreview(path)}
                        aria-label="Open preview to the side"
                        title="Open preview to the side (Ctrl+Shift+V)"
                        className="btn btn-ghost btn-icon h-6 w-6 max-md:hidden"
                    >
                        <Eye size={13} />
                    </button>
                )}

                {inPrompt ? (
                    <span className="flex items-center gap-2">
                        <button
                            onClick={() => showPrompt(path)}
                            title="Show this file inside the combined prompt"
                            className="flex items-center gap-1 font-semibold text-[var(--success)] hover:underline"
                        >
                            <Check size={12} />
                            {range ? `${capitalize(describeLines(range))} in prompt` : "In prompt"}
                        </button>
                        {range && (
                            <button
                                onClick={() => clearRange(path)}
                                title="Put the whole file in the prompt instead of these lines"
                                className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
                            >
                                Whole file
                            </button>
                        )}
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
                    // another group may still show this model; closed files are released elsewhere
                    keepCurrentModel
                    loading={<EditorLoading />}
                />
            </div>
        </div>
    );
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Right-click actions that send the selected lines to the prompt or the clipboard. */
function addPromptActions(editor: Monaco.editor.IStandaloneCodeEditor) {
    const selected = () => {
        const model = editor.getModel();
        const selection = editor.getSelection();
        return model && selection
            ? { path: pathFromUri(model.uri), lines: selectionLines(selection) }
            : null;
    };

    editor.addAction({
        id: "codepiler.addLinesToPrompt",
        label: "Add Selected Lines to Prompt",
        contextMenuGroupId: "0_codepiler",
        contextMenuOrder: 1,
        precondition: "editorHasSelection",
        run: () => {
            const target = selected();
            if (!target) return;
            useSelectionStore.getState().setRange(target.path, target.lines);
            const name = target.path.slice(target.path.lastIndexOf("/") + 1);
            toast({
                key: "add-lines",
                title: `Added ${describeLines(target.lines)} of ${name} to the prompt`,
                description:
                    "Only these lines go in. Use the whole file again from the bar above the code."
            });
        }
    });

    editor.addAction({
        id: "codepiler.copySelectionForPrompt",
        label: "Copy Selection with Its Path",
        contextMenuGroupId: "0_codepiler",
        contextMenuOrder: 2,
        precondition: "editorHasSelection",
        run: () => {
            const target = selected();
            if (target) void copyForPrompt(target.path, target.lines);
        }
    });
}

/**
 * Remembers where the cursor and scroll are in each file, to bring them back after a reload,
 * and applies a position restored from storage when its file is shown.
 */
function keepViewState(editor: Monaco.editor.IStandaloneCodeEditor) {
    const restore = () => {
        const model = editor.getModel();
        const saved = model && takeRestoredViewState(pathFromUri(model.uri));
        if (saved) editor.restoreViewState(saved as Monaco.editor.ICodeEditorViewState);
    };
    restore();
    editor.onDidChangeModel(restore);

    let timer: ReturnType<typeof setTimeout> | undefined;
    const remember = () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
            const model = editor.getModel();
            if (model) rememberViewState(pathFromUri(model.uri), editor.saveViewState());
        }, 500);
    };
    editor.onDidChangeCursorSelection(remember);
    editor.onDidScrollChange(remember);
    editor.onDidDispose(() => clearTimeout(timer));
}

export function EditorLoading() {
    return <p className="p-6 text-xs text-[var(--text-secondary)]">Loading the editor…</p>;
}
