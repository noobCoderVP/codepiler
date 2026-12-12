import {
    closeTabs,
    compareTabId,
    cycleTab,
    markdownTabId,
    moveTab,
    NO_TABS,
    openTab,
    parseTabId,
    pinTab,
    TabState,
    tabPaths
} from "./tabs";

/**
 * Editor groups: up to two tab rows side by side. The Prompt tab belongs to one group
 * (`promptGroup`), where `activeTab === null` shows it; the other group always shows a file,
 * and closes once its last tab closes.
 */
export type GroupId = 0 | 1;

export type GroupsState = {
    groups: TabState[];
    activeGroup: GroupId;
    promptGroup: GroupId;
};

export const MAX_GROUPS = 2;
export const ONE_GROUP: GroupsState = { groups: [NO_TABS], activeGroup: 0, promptGroup: 0 };

/** Drops empty groups other than the Prompt's, and renumbers what is left. */
function normalize(state: GroupsState): GroupsState {
    const keep = state.groups
        .map((group, index) => ({ group, index }))
        .filter(({ group, index }) => index === state.promptGroup || group.tabs.length > 0);

    const renumber = (old: number) => {
        const at = keep.findIndex(({ index }) => index === old);
        return (at === -1 ? 0 : at) as GroupId;
    };

    const promptGroup = renumber(state.promptGroup);
    const activeGroup = keep.some(({ index }) => index === state.activeGroup)
        ? renumber(state.activeGroup)
        : promptGroup;

    // only the Prompt's group may show the Prompt tab
    const groups = keep.map(({ group }, index) =>
        index !== promptGroup && group.activeTab === null
            ? { ...group, activeTab: group.tabs[0] ?? null }
            : group
    );

    return { groups, activeGroup, promptGroup };
}

function setGroup(state: GroupsState, group: GroupId, next: TabState): GroupsState {
    const groups = [...state.groups];
    groups[group] = next;
    return normalize({ ...state, groups });
}

/** A group that exists, or the next free one if `group` is one past the last (a new split). */
function target(state: GroupsState, group: GroupId): GroupId | null {
    if (group < state.groups.length) return group;
    if (group === state.groups.length && state.groups.length < MAX_GROUPS) return group;
    return null;
}

/** Shows `path` in `group`, at `index` among its tabs when given. A new group is made if needed. */
export function openIn(
    state: GroupsState,
    group: GroupId,
    path: string,
    { pin = false, index }: { pin?: boolean; index?: number } = {}
): GroupsState {
    const at = target(state, group);
    if (at === null) return openIn(state, state.activeGroup, path, { pin, index });

    let tabs = openTab(state.groups[at] ?? NO_TABS, path, pin);
    if (index !== undefined) tabs = moveTab(tabs, path, index);
    return setGroup({ ...state, activeGroup: at }, at, tabs);
}

/** Opens `path` in a group to the right: a new one, or the other one when both exist. */
export function splitRight(state: GroupsState, path: string): GroupsState {
    const other = (
        state.groups.length < MAX_GROUPS ? state.groups.length : 1 - state.activeGroup
    ) as GroupId;
    return openIn(state, other, path, { pin: true });
}

/** Moves a tab to another group (or a new one), or to another place in its own group. */
export function moveToGroup(
    state: GroupsState,
    path: string,
    from: GroupId,
    to: GroupId,
    index?: number
): GroupsState {
    if (from === to) {
        const tabs = state.groups[from];
        if (!tabs) return state;
        return setGroup({ ...state, activeGroup: from }, from, {
            ...moveTab(tabs, path, index ?? tabs.tabs.length),
            activeTab: path
        });
    }

    const at = target(state, to);
    if (at === null || !state.groups[from]?.tabs.includes(path)) return state;

    // open in the new place first, so closing the old one can't renumber the groups under us
    const groups = [...state.groups];
    let tabs = openTab(groups[at] ?? NO_TABS, path, true);
    if (index !== undefined) tabs = moveTab(tabs, path, index);
    groups[at] = tabs;
    groups[from] = closeTabs(groups[from], [path]);

    return normalize({ ...state, groups, activeGroup: at });
}

/** Moves the Prompt tab to `to`, which may be a new group on the right. */
export function movePrompt(state: GroupsState, to: GroupId): GroupsState {
    if (to === state.promptGroup) return state;
    const at = target(state, to);
    if (at === null) return state;

    const groups = [...state.groups];
    groups[at] = { ...(groups[at] ?? NO_TABS), activeTab: null };
    return normalize({ groups, promptGroup: at, activeGroup: at });
}

/** Closes `paths` in `group`; a group left without tabs closes, unless it has the Prompt tab. */
export function closeIn(state: GroupsState, group: GroupId, paths: Iterable<string>): GroupsState {
    const tabs = state.groups[group];
    return tabs ? setGroup(state, group, closeTabs(tabs, paths)) : state;
}

/** Reorders a tab within `group`. */
export function reorderIn(state: GroupsState, group: GroupId, path: string, index: number) {
    const tabs = state.groups[group];
    return tabs ? setGroup(state, group, moveTab(tabs, path, index)) : state;
}

/** Shows the tab `step` places away in `group`; the Prompt tab counts only in its own group. */
export function cycleIn(state: GroupsState, group: GroupId, step: number): GroupsState {
    const tabs = state.groups[group];
    if (!tabs) return state;
    if (group === state.promptGroup) return setGroup(state, group, cycleTab(tabs, step));

    const index = tabs.activeTab ? tabs.tabs.indexOf(tabs.activeTab) : 0;
    const count = tabs.tabs.length;
    if (count === 0) return state;
    const activeTab = tabs.tabs[(((index + step) % count) + count) % count];
    return setGroup(state, group, { ...tabs, activeTab });
}

/** Keeps a temporary tab open, in whichever group has it. */
export function pinEverywhere(state: GroupsState, path: string): GroupsState {
    const groups = state.groups.map((tabs) => pinTab(tabs, path));
    return groups.every((tabs, index) => tabs === state.groups[index])
        ? state
        : { ...state, groups };
}

export function showPromptTab(state: GroupsState): GroupsState {
    const { promptGroup } = state;
    return setGroup({ ...state, activeGroup: promptGroup }, promptGroup, {
        ...state.groups[promptGroup],
        activeTab: null
    });
}

export function focusGroup(state: GroupsState, group: GroupId): GroupsState {
    return group < state.groups.length && group !== state.activeGroup
        ? { ...state, activeGroup: group }
        : state;
}

/**
 * Groups read back from storage, keeping only files that still exist and fixing anything
 * that no longer fits (a missing active tab, a group number out of range).
 */
export function restoreGroups(saved: GroupsState, exists: (path: string) => boolean): GroupsState {
    const groups = (Array.isArray(saved?.groups) ? saved.groups : [])
        .slice(0, MAX_GROUPS)
        .map((group) => {
            const tabs = (group.tabs ?? []).filter((id) => tabPaths(id).every(exists));
            const activeTab =
                group.activeTab && tabs.includes(group.activeTab)
                    ? group.activeTab
                    : (tabs[0] ?? null);
            const previewTab =
                group.previewTab && tabs.includes(group.previewTab) ? group.previewTab : null;
            return { tabs, activeTab: group.activeTab === null ? null : activeTab, previewTab };
        });
    if (groups.length === 0) return ONE_GROUP;

    const clamp = (group: unknown) => (group === 1 && groups.length > 1 ? 1 : 0) as GroupId;
    return normalize({
        groups,
        activeGroup: clamp(saved.activeGroup),
        promptGroup: clamp(saved.promptGroup)
    });
}

/** Closes every tab showing `path`, its own or a comparison, e.g. once the file is deleted. */
export function closeFile(state: GroupsState, path: string): GroupsState {
    const groups = state.groups.map((group) =>
        closeTabs(
            group,
            group.tabs.filter((id) => tabPaths(id).includes(path))
        )
    );
    return normalize({ ...state, groups });
}

/**
 * Points tabs showing `from` at `to` after a rename, in place. A tab of `from`'s changes
 * closes: the renamed file counts as new.
 */
export function renameFile(state: GroupsState, from: string, to: string): GroupsState {
    const rename = (id: string) => {
        const tab = parseTabId(id);
        if (tab.kind === "file") return tab.path === from ? to : id;
        if (tab.kind === "changes") return id;
        if (tab.kind === "markdown") return tab.path === from ? markdownTabId(to) : id;
        const swap = (path: string) => (path === from ? to : path);
        return compareTabId(swap(tab.left), swap(tab.right));
    };

    const groups = state.groups.map((group) => {
        const kept = closeTabs(
            group,
            group.tabs.filter((id) => {
                const tab = parseTabId(id);
                return tab.kind === "changes" && tab.path === from;
            })
        );
        return {
            tabs: kept.tabs.map(rename),
            activeTab: kept.activeTab && rename(kept.activeTab),
            previewTab: kept.previewTab && rename(kept.previewTab)
        };
    });
    return normalize({ ...state, groups });
}

/** Tabs remembered per group, most recently shown first; null is the Prompt tab. */
export type RecentTabs = (string | null)[][];
const MAX_REMEMBERED = 20;

/** Puts each group's shown tab first among its recent ones, forgetting tabs that closed. */
export function updateRecent(recent: RecentTabs, state: GroupsState): RecentTabs {
    return state.groups.map((group, index) => {
        const open = new Set<string | null>(group.tabs);
        if (index === state.promptGroup) open.add(null);
        const rest = (recent[index] ?? []).filter((id) => open.has(id) && id !== group.activeTab);
        return [group.activeTab, ...rest].slice(0, MAX_REMEMBERED);
    });
}

/** A closed tab and where it was, to reopen it there. */
export type ClosedTab = { id: string; group: GroupId; index: number };

/** Tabs open in `prev` and in no group of `next`: closed, not moved to the other group. */
export function closedTabs(prev: GroupsState, next: GroupsState): ClosedTab[] {
    const open = new Set(next.groups.flatMap((group) => group.tabs));
    return prev.groups.flatMap((group, groupIndex) =>
        group.tabs.flatMap((id, index) =>
            open.has(id) ? [] : [{ id, group: groupIndex as GroupId, index }]
        )
    );
}

/** Every file shown in any group, in a tab of its own or a comparison. */
export function openPaths(state: GroupsState): Set<string> {
    return new Set(state.groups.flatMap((group) => group.tabs.flatMap(tabPaths)));
}
