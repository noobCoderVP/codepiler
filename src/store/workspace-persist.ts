import { create } from "zustand";
import { openPaths, restoreGroups } from "@/lib/editor-groups";
import { countTokensBatch } from "@/lib/token-count";
import { getViewStates, onViewStateChange, setRestoredViewStates } from "@/lib/view-states";
import {
    clearWorkspace,
    loadWorkspace,
    saveProject,
    saveState,
    StateRecord
} from "@/lib/workspace-db";
import { RepoFile } from "@/types/repo";
import { flushEdits, resetEditor, restoreEditor, useEditorStore } from "./editor-store";
import { useRepoStore } from "./repo-store";
import { useSelectionStore } from "./selection-store";
import { toast } from "./toast-store";
import { useViewerStore } from "./viewer-store";

/**
 * Keeps the open project, its edits, selection, tabs and cursor positions in IndexedDB, so a
 * reload brings them back. The files are written once per import; everything else a second
 * after the last change, and at once when the page is hidden or closed.
 */
type WorkspaceStorage = {
    /** True until the stored workspace has been restored, or found missing. */
    restoring: boolean;
    /** Set when saving failed, e.g. storage is full: leaving the page then loses edits. */
    failed: boolean;
};

export const useWorkspaceStorage = create<WorkspaceStorage>(() => ({
    restoring: true,
    failed: false
}));

const SAVE_DELAY_MS = 1000;

/** The import whose files are in storage; its state record is what later saves update. */
let storedImport = -1;
let timer: ReturnType<typeof setTimeout> | undefined;
/** Saves run one after another, so an older one can't finish last and win. */
let queue: Promise<void> = Promise.resolve();

const byteLength = (text: string) => new TextEncoder().encode(text).length;

/** The project's files as they were imported: edited files get their original text back. */
function importedFiles(): RepoFile[] {
    const { files } = useRepoStore.getState();
    const { originals } = useEditorStore.getState();
    return files.map((file) =>
        file.path in originals
            ? { ...file, content: originals[file.path], size: byteLength(originals[file.path]) }
            : file
    );
}

function currentState(): StateRecord {
    const contents = new Map(useRepoStore.getState().files.map((f) => [f.path, f.content]));
    const { groups, activeGroup, promptGroup, originals } = useEditorStore.getState();

    const edits: Record<string, string> = {};
    for (const path of Object.keys(originals)) {
        const content = contents.get(path);
        if (content !== undefined) edits[path] = content;
    }

    // positions only for open files: the rest would never be used
    const open = openPaths({ groups, activeGroup, promptGroup });
    const viewStates: Record<string, unknown> = {};
    for (const [path, state] of getViewStates()) {
        if (open.has(path)) viewStates[path] = state;
    }

    return {
        id: "state",
        edits,
        selected: [...useSelectionStore.getState().selected],
        ranges: useSelectionStore.getState().ranges,
        groups: { groups, activeGroup, promptGroup },
        viewStates,
        savedAt: Date.now()
    };
}

async function save() {
    const { files, tokenMap, importId } = useRepoStore.getState();
    if (files.length === 0) return;

    let ok: boolean;
    if (importId !== storedImport) {
        const project = {
            id: "project" as const,
            files: importedFiles(),
            tokenMap,
            savedAt: Date.now()
        };
        ok = await saveProject(project, currentState());
        if (ok) storedImport = importId;
    } else {
        ok = await saveState(currentState());
    }

    if (!ok && !useWorkspaceStorage.getState().failed) {
        useWorkspaceStorage.setState({ failed: true });
        toast({
            key: "workspace-storage",
            tone: "error",
            title: "Couldn't keep your work in this browser",
            description:
                "Browser storage is full or blocked, so a reload would lose your edits. Save a session or copy the prompt to keep them."
        });
    } else if (ok && useWorkspaceStorage.getState().failed) {
        useWorkspaceStorage.setState({ failed: false });
    }
}

function saveNow() {
    clearTimeout(timer);
    queue = queue.then(save, save);
    return queue;
}

function scheduleSave() {
    clearTimeout(timer);
    timer = setTimeout(() => void saveNow(), SAVE_DELAY_MS);
}

/** Starts saving the workspace as it changes. Returns a function that stops it. */
export function startWorkspacePersistence() {
    const unsubscribers = [
        useRepoStore.subscribe((state, prev) => {
            if (state.files !== prev.files || state.importId !== prev.importId) scheduleSave();
        }),
        useEditorStore.subscribe((state, prev) => {
            if (state.groups !== prev.groups || state.originals !== prev.originals) scheduleSave();
        }),
        useSelectionStore.subscribe((state, prev) => {
            if (state.selected !== prev.selected || state.ranges !== prev.ranges) scheduleSave();
        }),
        onViewStateChange(scheduleSave)
    ];

    // the last keystrokes and cursor moves before a reload or closing the tab
    const onHide = () => {
        if (document.visibilityState === "visible") return;
        flushEdits();
        void saveNow();
    };
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onHide);

    return () => {
        clearTimeout(timer);
        unsubscribers.forEach((unsubscribe) => unsubscribe());
        window.removeEventListener("pagehide", onHide);
        document.removeEventListener("visibilitychange", onHide);
    };
}

/**
 * Puts back the workspace stored before the last reload. Resolves to whether it did: not when
 * nothing is stored, or when a project was opened in the meantime.
 */
export async function restoreWorkspace(): Promise<boolean> {
    const saved = await loadWorkspace();
    const repo = useRepoStore.getState();
    if (!saved || repo.files.length > 0 || repo.loading) return false;

    const { project, state } = saved;
    const imported = new Map(project.files.map((file) => [file.path, file.content]));

    resetEditor();
    repo.setRepo(project.files, project.tokenMap);
    // these files are already stored; later saves only update the state
    storedImport = useRepoStore.getState().importId;

    const originals: Record<string, string> = {};
    for (const [path, content] of Object.entries(state?.edits ?? {})) {
        const original = imported.get(path);
        if (original === undefined || original === content) continue;
        originals[path] = original;
        repo.updateFile(path, content);
    }

    const selected = (state?.selected ?? []).filter((path) => imported.has(path));
    useSelectionStore.getState().setInitialSelection(selected);
    useSelectionStore.getState().setRanges(state?.ranges ?? {});
    restoreEditor(
        restoreGroups(state?.groups ?? { groups: [], activeGroup: 0, promptGroup: 0 }, (path) =>
            imported.has(path)
        ),
        originals
    );
    setRestoredViewStates(state?.viewStates ?? {});
    useViewerStore.setState({ activePath: selected[0] ?? null });

    // edited files were counted as imported
    const edited = Object.keys(originals);
    if (edited.length > 0) {
        void countTokensBatch(
            edited.map(
                (path) => useRepoStore.getState().files.find((f) => f.path === path)?.content ?? ""
            )
        ).then((counts) => {
            const current = useRepoStore.getState();
            edited.forEach((path, index) => {
                if (current.files.some((f) => f.path === path))
                    current.setFileTokens(path, counts[index]);
            });
        });
    }

    return true;
}

/** Closes the restored project and forgets the stored one: back to the start screen. */
export async function startOver() {
    clearTimeout(timer);
    await queue;
    await clearWorkspace();
    storedImport = -1;
    resetEditor();
    useRepoStore.getState().setRepo([], {});
    useRepoStore.getState().setLoadState({ summary: null, error: null });
    useSelectionStore.getState().setInitialSelection([]);
    useViewerStore.setState({ activePath: null });
}

/** Shared by every caller, so the workspace is restored at most once per page load. */
let restoring: Promise<boolean> | null = null;

/** Restores the stored workspace once, then keeps saving it. For the workspace page. */
export function initWorkspaceStorage() {
    let stop: (() => void) | null = null;
    let cancelled = false;

    restoring ??= restoreWorkspace().catch(() => false);
    void restoring.then((restored) => {
        if (cancelled) return;
        useWorkspaceStorage.setState({ restoring: false });
        stop = startWorkspacePersistence();
        if (!restored) return;

        const { originals } = useEditorStore.getState();
        const edits = Object.keys(originals).length;
        toast({
            key: "workspace-restored",
            title: "Your work was restored",
            description:
                edits > 0
                    ? `The project, your tabs and edits to ${edits} file${edits === 1 ? "" : "s"} are back.`
                    : "The project, your selection and tabs are back.",
            actions: [{ label: "Start over", onClick: () => void startOver() }]
        });
    });

    return () => {
        cancelled = true;
        stop?.();
    };
}
