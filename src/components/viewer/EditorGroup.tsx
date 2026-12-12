"use client";

import { DragEvent, useEffect, useState } from "react";
import { isEditorDrag, readTabDrag, TREE_DRAG_TYPE } from "@/lib/drag-types";
import { GroupId, MAX_GROUPS } from "@/lib/editor-groups";
import { getMonaco, useMonacoStatus } from "@/lib/monaco-setup";
import { parseTabId } from "@/lib/tabs";
import {
    focusGroup,
    moveTabToGroup,
    movePrompt,
    openFile,
    splitRight,
    useEditorStore
} from "@/store/editor-store";
import DiffView from "./DiffView";
import EditorTabs from "./EditorTabs";
import EditorUnavailable from "./EditorUnavailable";
import { addDroppedFiles, isOsFileDrag } from "./drop-files";
import FileEditor, { EditorLoading } from "./FileEditor";
import MarkdownPreview from "./MarkdownPreview";

type Props = {
    group: GroupId;
    /** The Prompt view, given to the group that holds the Prompt tab. */
    promptPane: React.ReactNode;
    promptFiles: number;
    actions?: React.ReactNode;
};

/**
 * Where a drag over a group will land: in it, or in a new group on its right; files from the
 * computer are added to the project.
 */
type Zone = "center" | "split" | "add";

/** A dragged file or tab dropped on this much of a group's right side opens a new group. */
const SPLIT_ZONE = 0.3;

/** The code editor the user is working in: the one shown in the active group, if any. */
export function activeCodeEditor() {
    const group = useEditorStore.getState().activeGroup;
    return getMonaco()
        ?.editor.getEditors()
        .find((editor) => {
            const pane = editor.getContainerDomNode().closest("[data-pane]");
            return (
                pane !== null &&
                !pane.classList.contains("hidden") &&
                pane.closest(`[data-editor-group="${group}"]`) !== null
            );
        });
}

/** Moves keyboard focus into a group's visible editor, e.g. after Alt+1. */
export function focusEditorGroup(group: GroupId) {
    focusGroup(group);
    window.requestAnimationFrame(() => {
        document
            .querySelector<HTMLElement>(
                `[data-editor-group="${group}"] [data-pane]:not(.hidden) textarea`
            )
            ?.focus();
    });
}

/** One editor group: its tab row, then the Prompt view or the open file. */
export default function EditorGroup({ group, promptPane, promptFiles, actions }: Props) {
    const tabs = useEditorStore((s) => s.groups[group]?.tabs);
    const activeTab = useEditorStore((s) => s.groups[group]?.activeTab ?? null);
    const hasPrompt = useEditorStore((s) => s.promptGroup === group);
    const canSplit = useEditorStore((s) => s.groups.length < MAX_GROUPS);
    const monacoStatus = useMonacoStatus();
    const [zone, setZone] = useState<Zone | null>(null);

    // The file editor stays mounted while the Prompt tab is shown, so switching back is
    // instant; it keeps showing the file last opened, if that tab is still open.
    const [lastFile, setLastFile] = useState<string | null>(null);
    if (activeTab && activeTab !== lastFile) setLastFile(activeTab);
    const filePane =
        activeTab ?? (lastFile && tabs?.includes(lastFile) ? lastFile : (tabs?.[0] ?? null));
    const promptShown = hasPrompt && activeTab === null;
    const paneTab = filePane === null ? null : parseTabId(filePane);

    // a drag cancelled with Escape, or dropped elsewhere, doesn't always send dragleave
    useEffect(() => {
        if (!zone) return;
        const clear = () => setZone(null);
        window.addEventListener("dragend", clear);
        window.addEventListener("drop", clear);
        return () => {
            window.removeEventListener("dragend", clear);
            window.removeEventListener("drop", clear);
        };
    }, [zone]);

    const zoneAt = (event: DragEvent): Zone => {
        const box = event.currentTarget.getBoundingClientRect();
        return canSplit && event.clientX > box.right - box.width * SPLIT_ZONE ? "split" : "center";
    };

    const onDragOver = (event: DragEvent) => {
        if (isOsFileDrag(event.dataTransfer.types)) {
            event.preventDefault();
            event.dataTransfer.dropEffect = "copy";
            if (zone !== "add") setZone("add");
            return;
        }
        if (!isEditorDrag(event.dataTransfer.types)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = event.dataTransfer.types.includes(TREE_DRAG_TYPE)
            ? "copy"
            : "move";
        const next = zoneAt(event);
        if (next !== zone) setZone(next);
    };

    const onDrop = (event: DragEvent) => {
        setZone(null);
        if (isOsFileDrag(event.dataTransfer.types)) {
            event.preventDefault();
            void addDroppedFiles(event.dataTransfer, group);
            return;
        }
        if (!isEditorDrag(event.dataTransfer.types)) return;
        event.preventDefault();
        const split = zoneAt(event) === "split";

        const treePath = event.dataTransfer.getData(TREE_DRAG_TYPE);
        if (treePath) {
            if (split) splitRight(treePath);
            else openFile(treePath, { pin: true, group });
            return;
        }

        const drag = readTabDrag(event.dataTransfer);
        if (!drag) return;
        const to = split ? ((group + 1) as GroupId) : group;
        if (drag.path === null) movePrompt(to);
        else if (drag.from !== to) moveTabToGroup(drag.path, drag.from, to);
    };

    return (
        <div
            data-editor-group={group}
            className="flex h-full min-w-0 flex-col"
            // clicking or tabbing into a group makes it the one keys and the status bar follow
            onMouseDownCapture={() => focusGroup(group)}
            onFocusCapture={() => focusGroup(group)}
        >
            <EditorTabs group={group} promptFiles={promptFiles} actions={actions} />

            <div
                className="relative flex min-h-0 flex-1 flex-col"
                onDragOver={onDragOver}
                onDrop={onDrop}
                onDragLeave={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget as Node)) setZone(null);
                }}
            >
                {hasPrompt && (
                    <div
                        data-pane
                        className={promptShown ? "flex min-h-0 flex-1 flex-col" : "hidden"}
                    >
                        {promptPane}
                    </div>
                )}

                {filePane && paneTab && (
                    <div
                        data-pane
                        className={promptShown ? "hidden" : "flex min-h-0 flex-1 flex-col"}
                    >
                        {paneTab.kind === "markdown" ? (
                            <MarkdownPreview path={paneTab.path} />
                        ) : (
                            <MonacoGate status={monacoStatus}>
                                {paneTab.kind === "file" ? (
                                    <FileEditor path={paneTab.path} group={group} />
                                ) : (
                                    // a new view per tab: the diff editor takes its texts only once
                                    <DiffView key={filePane} tab={paneTab} group={group} />
                                )}
                            </MonacoGate>
                        )}
                    </div>
                )}

                {zone && (
                    <div
                        aria-hidden
                        className={`editor-drop-zone ${zone === "split" ? "left-1/2" : "left-0"}`}
                    >
                        {zone === "add" && (
                            <span className="absolute inset-x-0 top-1/3 text-center text-sm font-semibold text-[var(--accent)]">
                                Drop to add to the project
                            </span>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

/** Editors wait for the editor code (and the languages set up for it) to load. */
export function MonacoGate({
    status,
    children
}: {
    status: ReturnType<typeof useMonacoStatus>;
    children: React.ReactNode;
}) {
    if (status === "failed") return <EditorUnavailable />;
    if (status === "loading") return <EditorLoading />;
    return children;
}
