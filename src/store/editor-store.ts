import { create } from "zustand";
import { closeTabs, cycleTab, moveTab, NO_TABS, openTab, pinTab, TabState } from "@/lib/tabs";
import { countTokensBatch } from "@/lib/token-count";
import { useRepoStore } from "./repo-store";
import { useViewerStore } from "./viewer-store";

type EditorState = TabState & {
    /** The content each edited file had when it was imported, by path. */
    originals: Record<string, string>;
};

export const useEditorStore = create<EditorState>(() => ({ ...NO_TABS, originals: {} }));

const setTabs = (change: (state: TabState) => TabState) =>
    useEditorStore.setState((state) => change(state));

/** Shows a file in a tab: a temporary one, unless `pin` keeps it open. */
export function openFile(path: string, { pin = false } = {}) {
    setTabs((state) => openTab(state, path, pin));
}

/** Shows the Prompt tab, scrolled to `path` when it is given. */
export function showPrompt(path?: string) {
    useEditorStore.setState({ activeTab: null });
    if (path) useViewerStore.setState({ activePath: path });
}

export const keepTabOpen = (path: string) => setTabs((state) => pinTab(state, path));
export const closeTab = (path: string) => setTabs((state) => closeTabs(state, [path]));
export function closeActiveTab() {
    const { activeTab } = useEditorStore.getState();
    if (activeTab) closeTab(activeTab);
}

export const closeAllTabs = () => setTabs((state) => closeTabs(state, state.tabs));
export const moveTabTo = (path: string, index: number) =>
    setTabs((state) => moveTab(state, path, index));
export const cycleTabs = (step: number) => setTabs((state) => cycleTab(state, step));

export function closeOtherTabs(path: string) {
    setTabs((state) =>
        closeTabs(
            { ...state, activeTab: path },
            state.tabs.filter((tab) => tab !== path)
        )
    );
}

export function closeTabsToRight(path: string) {
    setTabs((state) => {
        const index = state.tabs.indexOf(path);
        return closeTabs(state, state.tabs.slice(index + 1));
    });
}

/** Edits wait this long after the last keystroke before the prompt is rebuilt with them. */
const EDIT_DELAY_MS = 250;
const pendingEdits = new Map<string, { content: string; timer: ReturnType<typeof setTimeout> }>();

/**
 * Records an edit made in the editor. It reaches the project, and so the prompt, saved
 * sessions and token counts, after a short pause; flushEdits() applies it at once.
 */
export function editFile(path: string, content: string) {
    keepTabOpen(path);

    const pending = pendingEdits.get(path);
    if (pending) clearTimeout(pending.timer);
    const timer = setTimeout(() => applyEdit(path), EDIT_DELAY_MS);
    pendingEdits.set(path, { content, timer });
}

/** Applies edits still waiting for their pause, e.g. right before the prompt is copied. */
export function flushEdits() {
    for (const path of [...pendingEdits.keys()]) applyEdit(path);
}

function applyEdit(path: string) {
    const pending = pendingEdits.get(path);
    if (!pending) return;
    clearTimeout(pending.timer);
    pendingEdits.delete(path);

    const { content } = pending;
    const repo = useRepoStore.getState();
    const file = repo.files.find((f) => f.path === path);
    if (!file || file.content === content) return;

    useEditorStore.setState(({ originals }) => {
        const original = originals[path] ?? file.content;
        const next = { ...originals };
        // typing a file back to how it was imported makes it unedited again
        if (content === original) delete next[path];
        else next[path] = original;
        return { originals: next };
    });
    repo.updateFile(path, content);

    void countTokensBatch([content]).then(([tokens]) => {
        const current = useRepoStore.getState().files.find((f) => f.path === path);
        // a later edit or another project has replaced this content meanwhile
        if (current?.content === content) useRepoStore.getState().setFileTokens(path, tokens);
    });
}

/** Closes every tab and forgets edits, for a newly opened project. */
export function resetEditor() {
    for (const { timer } of pendingEdits.values()) clearTimeout(timer);
    pendingEdits.clear();
    useEditorStore.setState({ ...NO_TABS, originals: {} });
}
