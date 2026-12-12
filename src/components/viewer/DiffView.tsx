"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DiffEditor, DiffOnMount } from "@monaco-editor/react";
import type * as Monaco from "monaco-editor";
import { ArrowDown, ArrowUp, RotateCcw } from "lucide-react";
import type { GroupId } from "@/lib/editor-groups";
import { fileUri, languageForPath, trackStatus, useEditorTheme } from "@/lib/monaco-setup";
import { TabKind } from "@/lib/tabs";
import { editFile, flushEdits, openFile, useEditorStore } from "@/store/editor-store";
import { useRepoStore } from "@/store/repo-store";
import { useUiStore } from "@/store/ui-store";
import { bindWorkspaceKeys } from "./editor-keys";
import { EditorLoading } from "./FileEditor";

type Props = {
    tab: Extract<TabKind, { kind: "changes" | "compare" }>;
    group: GroupId;
};

// each view of a file's changes has its own model for the imported text, disposed with it
let originalModels = 0;
const originalUri = (path: string) =>
    `codepiler-original:/${++originalModels}/${path.split("/").map(encodeURIComponent).join("/")}`;

/**
 * Two versions side by side: an edited file next to how it was imported, or two files.
 * The right side (both sides for two files) is the file's own model, shared with its tab, so
 * edits made here are ordinary edits that reach the prompt.
 */
export default function DiffView({ tab, group }: Props) {
    const left = tab.kind === "compare" ? tab.left : tab.path;
    const right = tab.kind === "compare" ? tab.right : tab.path;
    const leftFile = useRepoStore((s) => s.files.find((f) => f.path === left));
    const rightFile = useRepoStore((s) => s.files.find((f) => f.path === right));
    const original = useEditorStore((s) => s.originals[right]);

    if (!leftFile || !rightFile) return null;
    if (tab.kind === "changes" && original === undefined) {
        return (
            <div className="flex flex-col items-start gap-2 p-6 text-sm text-[var(--text-secondary)]">
                <p>No changes: this file is as it was imported.</p>
                <button
                    onClick={() => openFile(right, { pin: true, group })}
                    className="btn btn-secondary btn-sm"
                >
                    Open the file
                </button>
            </div>
        );
    }

    return (
        <DiffPane
            left={left}
            right={right}
            leftText={tab.kind === "changes" ? (original ?? "") : leftFile.content}
            rightText={rightFile.content}
            changes={tab.kind === "changes"}
            group={group}
        />
    );
}

type PaneProps = {
    left: string;
    right: string;
    leftText: string;
    rightText: string;
    /** Whether the left side is the right file as imported, rather than another file. */
    changes: boolean;
    group: GroupId;
};

function DiffPane({ left, right, leftText, rightText, changes, group }: PaneProps) {
    const fontSize = useUiStore((s) => s.fontSize);
    const wordWrap = useUiStore((s) => s.wordWrap);
    const lineNumbers = useUiStore((s) => s.lineNumbers);
    const whitespace = useUiStore((s) => s.whitespace);
    const { theme, beforeMount } = useEditorTheme();
    const [diffEditor, setDiffEditor] = useState<Monaco.editor.IStandaloneDiffEditor | null>(null);
    const [changeCount, setChangeCount] = useState<number | null>(null);

    // The wrapper writes later values of these into the models, over the user's edits, so it
    // gets the text once; models that already exist keep their own.
    const [initial] = useState(() => ({
        leftText,
        rightText,
        leftUri: changes ? originalUri(left) : fileUri(left)
    }));

    const status = useRef<ReturnType<typeof trackStatus> | null>(null);
    useEffect(() => () => status.current?.stop(), []);
    const activeGroup = useEditorStore((s) => s.activeGroup === group);
    useEffect(() => {
        if (activeGroup) status.current?.report();
    }, [activeGroup]);

    const handleMount: DiffOnMount = (editor, monaco) => {
        setDiffEditor(editor);
        const sides: [Monaco.editor.IStandaloneCodeEditor, string | null][] = [
            [editor.getModifiedEditor(), right],
            // the imported text on the left of a file's changes isn't a file to edit
            [editor.getOriginalEditor(), changes ? null : left]
        ];
        for (const [side, path] of sides) {
            bindWorkspaceKeys(side, monaco);
            if (path) {
                side.onDidChangeModelContent(() => {
                    const model = side.getModel();
                    if (model) editFile(path, model.getValue());
                });
            }
        }

        status.current = trackStatus(
            editor.getModifiedEditor(),
            monaco,
            "file",
            () => useEditorStore.getState().activeGroup === group
        );
        // The wrapper would dispose this model before the diff editor lets go of it, which
        // the editor reports as an error; so it is kept there and disposed here, afterwards.
        const imported = changes ? editor.getModel()?.original : null;
        if (imported) editor.onDidDispose(() => setTimeout(() => imported.dispose()));

        const count = () => setChangeCount(editor.getLineChanges()?.length ?? null);
        editor.onDidUpdateDiff(count);
        count();
    };

    const options = useMemo<Monaco.editor.IStandaloneDiffEditorConstructionOptions>(
        () => ({
            automaticLayout: true,
            fontSize,
            wordWrap: wordWrap ? "on" : "off",
            originalEditable: !changes,
            renderSideBySide: true,
            // narrow screens show one column with removed lines above added ones
            useInlineViewWhenSpaceIsLimited: true,
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            padding: { top: 8, bottom: 8 },
            lineNumbersMinChars: 3,
            lineNumbers,
            renderWhitespace: whitespace,
            fixedOverflowWidgets: true,
            dropIntoEditor: { enabled: false }
        }),
        [fontSize, wordWrap, changes, lineNumbers, whitespace]
    );

    // Revert is an edit like any other, so Ctrl+Z brings the changes back
    const revert = () => {
        const editor = diffEditor?.getModifiedEditor();
        const model = editor?.getModel();
        if (!editor || !model) return;
        editor.pushUndoStop();
        editor.executeEdits("revert", [{ range: model.getFullModelRange(), text: leftText }]);
        editor.pushUndoStop();
        flushEdits();
    };

    const name = (path: string) => path.slice(path.lastIndexOf("/") + 1);
    const language = languageForPath(right, initial.rightText);

    return (
        <div className="flex h-full flex-col">
            <div className="flex min-h-8 shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs">
                <p className="flex min-w-0 flex-1 items-center gap-1.5 text-[var(--text-secondary)]">
                    {changes ? (
                        <span className="truncate" title={right}>
                            <span className="font-medium text-[var(--text-primary)]">
                                {name(right)}
                            </span>
                            : as imported ↔ with your edits
                        </span>
                    ) : (
                        <span className="truncate" title={`${left} ↔ ${right}`}>
                            <span className="font-medium text-[var(--text-primary)]">{left}</span>
                            {" ↔ "}
                            <span className="font-medium text-[var(--text-primary)]">{right}</span>
                        </span>
                    )}
                </p>

                {changeCount !== null && (
                    <span className="tabular-nums text-[var(--text-secondary)]">
                        {changeCount === 0
                            ? "No differences"
                            : `${changeCount} ${changeCount === 1 ? "change" : "changes"}`}
                    </span>
                )}

                <span className="flex items-center">
                    <button
                        onClick={() => diffEditor?.goToDiff("previous")}
                        disabled={!changeCount}
                        aria-label="Previous change"
                        title="Previous change"
                        className="btn btn-ghost btn-icon h-6 w-6"
                    >
                        <ArrowUp size={13} />
                    </button>
                    <button
                        onClick={() => diffEditor?.goToDiff("next")}
                        disabled={!changeCount}
                        aria-label="Next change"
                        title="Next change"
                        className="btn btn-ghost btn-icon h-6 w-6"
                    >
                        <ArrowDown size={13} />
                    </button>
                </span>

                {changes && (
                    <button
                        onClick={revert}
                        title="Undo all your changes to this file (Ctrl+Z brings them back)"
                        className="flex items-center gap-1 font-semibold text-[var(--accent)] hover:underline"
                    >
                        <RotateCcw size={12} />
                        Revert all
                    </button>
                )}
            </div>

            <div className="relative min-h-0 flex-1">
                <DiffEditor
                    height="100%"
                    original={initial.leftText}
                    modified={initial.rightText}
                    originalModelPath={initial.leftUri}
                    modifiedModelPath={fileUri(right)}
                    language={language}
                    originalLanguage={changes ? language : languageForPath(left, initial.leftText)}
                    theme={theme}
                    beforeMount={beforeMount}
                    onMount={handleMount}
                    options={options}
                    // file models are shared with tabs and released once no tab shows them
                    keepCurrentOriginalModel
                    keepCurrentModifiedModel
                    loading={<EditorLoading />}
                />
            </div>
        </div>
    );
}
