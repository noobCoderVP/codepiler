/**
 * Open editor tabs, by id: a file's path, or an id from diffTabId or compareTabId. The Prompt
 * tab is always there and isn't listed: `activeTab` is null while it is shown. At most one tab is temporary (`previewTab`): opening another file
 * replaces it, and double-clicking or editing it keeps it open.
 */
export type TabState = {
    tabs: string[];
    activeTab: string | null;
    previewTab: string | null;
};

export const NO_TABS: TabState = { tabs: [], activeTab: null, previewTab: null };

/**
 * What a tab shows: a file, a file's changes since it was imported, a Markdown file rendered,
 * or two files side by side.
 */
export type TabKind =
    | { kind: "file"; path: string }
    | { kind: "changes"; path: string }
    | { kind: "markdown"; path: string }
    | { kind: "compare"; left: string; right: string };

// paths never contain "\0", so these ids can't be mistaken for a file's path
export const changesTabId = (path: string) => `\0changes\0${path}`;
export const compareTabId = (left: string, right: string) => `\0compare\0${left}\0${right}`;
export const markdownTabId = (path: string) => `\0markdown\0${path}`;

/** Whether a file is Markdown, which can be shown rendered. */
export const isMarkdown = (path: string) => /\.(md|mdx|markdown)$/i.test(path);

export function parseTabId(id: string): TabKind {
    if (!id.startsWith("\0")) return { kind: "file", path: id };
    const [, kind, first = "", second] = id.split("\0");
    if (kind === "compare" && second !== undefined) return { kind, left: first, right: second };
    return { kind: kind === "markdown" ? "markdown" : "changes", path: first };
}

/** The files a tab shows. */
export function tabPaths(id: string): string[] {
    const tab = parseTabId(id);
    return tab.kind === "compare" ? [tab.left, tab.right] : [tab.path];
}

/** The file a tab is about: its own, or for a comparison the one on the right. */
export function tabFile(id: string | null): string | null {
    if (id === null) return null;
    const paths = tabPaths(id);
    return paths[paths.length - 1];
}

/** Shows `path`, opening it next to the active tab or in place of the temporary tab. */
export function openTab(state: TabState, path: string, pin = false): TabState {
    if (state.tabs.includes(path)) {
        const previewTab = pin && state.previewTab === path ? null : state.previewTab;
        return { ...state, activeTab: path, previewTab };
    }

    const tabs = [...state.tabs];
    const previewIndex = state.previewTab ? tabs.indexOf(state.previewTab) : -1;

    if (previewIndex !== -1) {
        tabs[previewIndex] = path;
    } else {
        const activeIndex = state.activeTab ? tabs.indexOf(state.activeTab) : -1;
        tabs.splice(activeIndex === -1 ? tabs.length : activeIndex + 1, 0, path);
    }

    return { tabs, activeTab: path, previewTab: pin ? null : path };
}

/** Keeps a temporary tab open. */
export function pinTab(state: TabState, path: string): TabState {
    return state.previewTab === path ? { ...state, previewTab: null } : state;
}

/**
 * Closes `paths`. If the active tab closes, the one that took its place is shown, else the
 * one before it, else the Prompt tab.
 */
export function closeTabs(state: TabState, paths: Iterable<string>): TabState {
    const closing = new Set(paths);
    const tabs = state.tabs.filter((path) => !closing.has(path));
    if (tabs.length === state.tabs.length) return state;

    let activeTab = state.activeTab;
    if (activeTab && closing.has(activeTab)) {
        // the first open tab after the closed one, else the last open one before it
        const index = state.tabs.indexOf(activeTab);
        const after = state.tabs.slice(index + 1).find((path) => !closing.has(path));
        activeTab = after ?? tabs.filter((path) => state.tabs.indexOf(path) < index).pop() ?? null;
    }

    const previewTab = state.previewTab && closing.has(state.previewTab) ? null : state.previewTab;
    return { tabs, activeTab, previewTab };
}

/** Moves `path` so it ends up at `index` among the tabs. */
export function moveTab(state: TabState, path: string, index: number): TabState {
    const from = state.tabs.indexOf(path);
    if (from === -1) return state;

    const tabs = state.tabs.filter((tab) => tab !== path);
    const to = Math.max(0, Math.min(index, tabs.length));
    if (to === from) return state;

    tabs.splice(to, 0, path);
    return { ...state, tabs };
}

/** Shows the tab `step` places away, the Prompt tab first, wrapping around at either end. */
export function cycleTab(state: TabState, step: number): TabState {
    const order = [null, ...state.tabs];
    const index = order.indexOf(state.activeTab);
    const next = order[(((index + step) % order.length) + order.length) % order.length];
    return { ...state, activeTab: next };
}

const fileName = (path: string) => path.slice(path.lastIndexOf("/") + 1);

/**
 * Labels for tabs: the file name, plus as much of its folder as tells apart files with the
 * same name, like "index.ts" with "src/a" and "src/b". A comparison shows both names.
 */
export function tabLabels(ids: string[]): Record<string, { name: string; detail: string }> {
    const labels: Record<string, { name: string; detail: string }> = {};
    const paths: string[] = [];
    for (const id of ids) {
        const tab = parseTabId(id);
        if (tab.kind === "file") paths.push(id);
        else if (tab.kind === "changes" || tab.kind === "markdown")
            labels[id] = {
                name: fileName(tab.path),
                detail: tab.kind === "changes" ? "changes" : "preview"
            };
        else labels[id] = { name: `${fileName(tab.left)} ↔ ${fileName(tab.right)}`, detail: "" };
    }

    const byName = new Map<string, string[]>();
    for (const path of paths) {
        const name = path.slice(path.lastIndexOf("/") + 1);
        byName.set(name, [...(byName.get(name) ?? []), path]);
    }

    for (const [name, group] of byName) {
        const folders = group.map((path) => path.split("/").slice(0, -1));
        const longest = Math.max(...folders.map((parts) => parts.length));

        // the fewest trailing folders that give every file in the group its own label
        let depth = 1;
        while (
            group.length > 1 &&
            depth < longest &&
            new Set(folders.map((parts) => parts.slice(-depth).join("/"))).size < group.length
        ) {
            depth++;
        }

        group.forEach((path, index) => {
            const parts = folders[index];
            const shown = parts.slice(-depth).join("/");
            labels[path] = {
                name,
                detail: group.length > 1 ? (parts.length > depth ? `…/${shown}` : shown) : ""
            };
        });
    }

    return labels;
}
