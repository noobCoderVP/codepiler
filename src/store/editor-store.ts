import { create } from "zustand";
import {
    ClosedTab,
    closedTabs,
    closeFile,
    closeIn,
    cycleIn,
    focusGroup as focusGroupIn,
    GroupId,
    GroupsState,
    moveToGroup,
    movePrompt as movePromptIn,
    ONE_GROUP,
    openIn,
    RecentTabs,
    pinEverywhere,
    renameFile,
    reorderIn,
    showPromptTab,
    splitRight as splitRightIn,
    updateRecent
} from "@/lib/editor-groups";
import {
    changesTabId,
    compareTabId,
    isMarkdown,
    markdownTabId,
    parseTabId,
    tabFile,
    tabPaths,
    TabState
} from "@/lib/tabs";
import { countTokensBatch } from "@/lib/token-count";
import { clearViewStates } from "@/lib/view-states";
import { Changes } from "@/lib/workspace-changes";
import { useRepoStore } from "./repo-store";
import { useViewerStore } from "./viewer-store";

/**
 * Editor groups, plus `tabs`, `activeTab` and `previewTab`: a copy of the active group's,
 * for the places that only care about the editor the user is working in. `activeFile` is
 * the file its active tab is about, also when that tab compares files.
 */
type EditorState = GroupsState &
    TabState &
    Changes & {
        activeFile: string | null;
        /** A file picked with Select for Compare, waiting for the file to compare it with. */
        compareCandidate: string | null;
        /** A place to show once its file's editor is ready, set by openFileAt. */
        pendingReveal: Reveal | null;
    };

/** Text to select and scroll to in a file: `length` characters from line, column (from 1). */
export type Reveal = { path: string; line: number; column: number; length: number };

const withMirror = (state: GroupsState) => {
    const active = state.groups[state.activeGroup];
    return {
        groups: state.groups,
        activeGroup: state.activeGroup,
        promptGroup: state.promptGroup,
        ...active,
        activeFile: tabFile(active?.activeTab ?? null)
    };
};

export const useEditorStore = create<EditorState>(() => ({
    ...withMirror(ONE_GROUP),
    compareCandidate: null,
    originals: {},
    created: new Set(),
    deleted: {},
    pendingReveal: null
}));

const setGroups = (change: (state: GroupsState) => GroupsState) =>
    useEditorStore.setState((state) => {
        const next = change(state);
        return next === state ? state : withMirror(next);
    });

const groupOr = (state: GroupsState, group?: GroupId) => group ?? state.activeGroup;

/** Shows a file in a tab: a temporary one, unless `pin` keeps it open. */
export function openFile(
    path: string,
    { pin = false, group, index }: { pin?: boolean; group?: GroupId; index?: number } = {}
) {
    setGroups((state) => openIn(state, groupOr(state, group), path, { pin, index }));
}

/** Opens a file, kept open, at a line, selecting `length` characters from `column`. */
export function openFileAt(
    path: string,
    line: number,
    { column = 1, length = 0, group }: { column?: number; length?: number; group?: GroupId } = {}
) {
    openFile(path, { pin: true, group });
    useEditorStore.setState({ pendingReveal: { path, line, column, length } });
}

/** Called by the editor that showed the pending place. */
export const clearPendingReveal = () => useEditorStore.setState({ pendingReveal: null });

/** Shows the Prompt tab, scrolled to `path` when it is given. */
export function showPrompt(path?: string) {
    setGroups(showPromptTab);
    if (path) useViewerStore.setState({ activePath: path });
}

export const keepTabOpen = (path: string) => setGroups((state) => pinEverywhere(state, path));
export const closeTab = (path: string, group?: GroupId) =>
    setGroups((state) => closeIn(state, groupOr(state, group), [path]));
export function closeActiveTab() {
    const { activeTab } = useEditorStore.getState();
    if (activeTab) closeTab(activeTab);
}

export const closeAllTabs = (group?: GroupId) =>
    setGroups((state) => {
        const at = groupOr(state, group);
        return closeIn(state, at, state.groups[at]?.tabs ?? []);
    });
export const moveTabTo = (path: string, index: number, group?: GroupId) =>
    setGroups((state) => reorderIn(state, groupOr(state, group), path, index));
export const cycleTabs = (step: number) =>
    setGroups((state) => cycleIn(state, state.activeGroup, step));

export function closeOtherTabs(path: string, group?: GroupId) {
    setGroups((state) => {
        const at = groupOr(state, group);
        const tabs = state.groups[at];
        if (!tabs) return state;
        // the kept tab is shown, so closing the active one doesn't jump elsewhere first
        const groups = state.groups.map((g, i) => (i === at ? { ...g, activeTab: path } : g));
        return closeIn(
            { ...state, groups },
            at,
            tabs.tabs.filter((tab) => tab !== path)
        );
    });
}

export function closeTabsToRight(path: string, group?: GroupId) {
    setGroups((state) => {
        const at = groupOr(state, group);
        const tabs = state.groups[at]?.tabs ?? [];
        return closeIn(state, at, tabs.slice(tabs.indexOf(path) + 1));
    });
}

/** Opens `path`, by default the active file, in a group to the right. */
export function splitRight(path?: string | null) {
    const file = path ?? useEditorStore.getState().activeTab;
    if (file) setGroups((state) => splitRightIn(state, file));
}

export const moveTabToGroup = (path: string, from: GroupId, to: GroupId, index?: number) =>
    setGroups((state) => moveToGroup(state, path, from, to, index));
export const movePrompt = (to: GroupId) => setGroups((state) => movePromptIn(state, to));
export const focusGroup = (group: GroupId) => setGroups((state) => focusGroupIn(state, group));

/** Closes every tab showing a file, e.g. once it is deleted. */
export const closeFileTabs = (path: string) => setGroups((state) => closeFile(state, path));
/** Points tabs showing a renamed file at its new path. */
export const renameFileTabs = (from: string, to: string) =>
    setGroups((state) => renameFile(state, from, to));

/** Records files added, deleted or renamed since the import. */
export const updateChanges = (change: (changes: Changes) => Changes) =>
    useEditorStore.setState(({ originals, created, deleted }) =>
        change({ originals, created, deleted })
    );

// Tabs recently shown, per group, and tabs recently closed, for going back to them. They
// follow every change to the groups, however it was made.
let recent: RecentTabs = [[null]];
let closed: ClosedTab[] = [];
const MAX_CLOSED = 20;
/** A walk back through the recent tabs: presses close together go further back. */
let walk: {
    group: GroupId;
    order: (string | null)[];
    index: number;
    timer?: ReturnType<typeof setTimeout>;
} | null = null;
const WALK_PAUSE_MS = 1000;

useEditorStore.subscribe((state, prev) => {
    if (state.groups === prev.groups) return;
    // during a walk the order stays put, so each press goes one step further
    if (!walk) recent = updateRecent(recent, state);
    closed = [...closed, ...closedTabs(prev, state)].slice(-MAX_CLOSED);
});

function endWalk() {
    walk = null;
    recent = updateRecent(recent, useEditorStore.getState());
}

/**
 * Shows the tab used before this one; pressed again within a second, the one before that,
 * and so on. `step` -1 walks back the other way.
 */
export function showRecentTab(step: 1 | -1) {
    const group = useEditorStore.getState().activeGroup;
    if (!walk || walk.group !== group) {
        walk = { group, order: [...(recent[group] ?? [])], index: 0 };
    }
    clearTimeout(walk.timer);
    walk.timer = setTimeout(endWalk, WALK_PAUSE_MS);

    const index = walk.index + step;
    const id = walk.order[index];
    if (id === undefined) return;
    walk.index = index;
    if (id === null) showPrompt();
    else openFile(id, { group });
}

/** Reopens the tab closed last, where it was, if its files are still there. */
export function reopenClosedTab() {
    const exists = new Set(useRepoStore.getState().files.map((file) => file.path));
    while (closed.length > 0) {
        const tab = closed.pop()!;
        const open = useEditorStore.getState().groups.some((group) => group.tabs.includes(tab.id));
        if (open || !tabPaths(tab.id).every((path) => exists.has(path))) continue;
        openFile(tab.id, { pin: true, group: tab.group, index: tab.index });
        return true;
    }
    return false;
}

/** Shows a Markdown file rendered, in the other group: by default the active tab's file. */
export function openMarkdownPreview(path?: string) {
    const { activeTab } = useEditorStore.getState();
    const tab = activeTab === null ? null : parseTabId(activeTab);
    const file = path ?? (tab?.kind === "file" ? tab.path : null);
    if (file && isMarkdown(file)) splitRight(markdownTabId(file));
}

/** Opens a tab showing an edited file next to how it was imported. */
export const openChanges = (path: string) => openFile(changesTabId(path), { pin: true });

export const selectForCompare = (path: string) =>
    useEditorStore.setState({ compareCandidate: path });

/** Opens a tab comparing the file picked with Select for Compare (left) with `path` (right). */
export function compareWith(path: string) {
    const { compareCandidate } = useEditorStore.getState();
    if (!compareCandidate || compareCandidate === path) return;
    useEditorStore.setState({ compareCandidate: null });
    openFile(compareTabId(compareCandidate, path), { pin: true });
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
    // two editors showing the same file both report each change
    if (pending?.content === content) return;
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

    // a file added since the import has no imported text to compare with
    useEditorStore.setState(({ originals, created }) => {
        if (created.has(path)) return {};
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

/** Puts back tabs and what changed since the import, read from storage after a reload. */
export function restoreEditor(groups: GroupsState, changes: Changes) {
    useEditorStore.setState({ ...withMirror(groups), ...changes });
}

/** Closes every tab and forgets edits, for a newly opened project. */
export function resetEditor() {
    for (const { timer } of pendingEdits.values()) clearTimeout(timer);
    pendingEdits.clear();
    clearViewStates();
    useEditorStore.setState({
        ...withMirror(ONE_GROUP),
        compareCandidate: null,
        originals: {},
        created: new Set(),
        deleted: {},
        pendingReveal: null
    });
    // tabs of the last project mean nothing in the next
    clearTimeout(walk?.timer);
    walk = null;
    recent = [[null]];
    closed = [];
}
