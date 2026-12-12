import { describe, expect, it } from "vitest";
import {
    closedTabs,
    closeFile,
    closeIn,
    cycleIn,
    GroupsState,
    moveToGroup,
    movePrompt,
    ONE_GROUP,
    openIn,
    openPaths,
    renameFile,
    restoreGroups,
    pinEverywhere,
    showPromptTab,
    splitRight,
    updateRecent
} from "./editor-groups";
import { changesTabId, compareTabId, markdownTabId } from "./tabs";

const tabs = (list: string[], activeTab: string | null, previewTab: string | null = null) => ({
    tabs: list,
    activeTab,
    previewTab
});

/** One group with a and b open, b active. */
const oneGroup: GroupsState = { ...ONE_GROUP, groups: [tabs(["a", "b"], "b")] };
/** a, b on the left; c on the right, which is active. */
const twoGroups: GroupsState = {
    groups: [tabs(["a", "b"], "b"), tabs(["c"], "c")],
    activeGroup: 1,
    promptGroup: 0
};

describe("splitRight", () => {
    it("opens the file in a new group on the right and makes it active", () => {
        expect(splitRight(oneGroup, "b")).toEqual({
            groups: [tabs(["a", "b"], "b"), tabs(["b"], "b")],
            activeGroup: 1,
            promptGroup: 0
        });
    });

    it("uses the other group when there are already two", () => {
        const state = splitRight(twoGroups, "c");
        expect(state.groups).toHaveLength(2);
        expect(state.groups[0]).toEqual(tabs(["a", "b", "c"], "c"));
        expect(state.activeGroup).toBe(0);
    });
});

describe("openIn", () => {
    it("opens at a given position", () => {
        expect(openIn(oneGroup, 0, "x", { pin: true, index: 0 }).groups[0].tabs).toEqual([
            "x",
            "a",
            "b"
        ]);
    });

    it("falls back to the active group past the second group", () => {
        const state = openIn(twoGroups, 0, "x");
        expect(openIn(state, 1, "y").groups).toHaveLength(2);
    });
});

describe("closeIn", () => {
    it("closes a group once its last tab closes", () => {
        expect(closeIn(twoGroups, 1, ["c"])).toEqual({
            groups: [tabs(["a", "b"], "b")],
            activeGroup: 0,
            promptGroup: 0
        });
    });

    it("keeps the Prompt's group and shows the Prompt tab", () => {
        const state = closeIn(twoGroups, 0, ["a", "b"]);
        expect(state.groups).toEqual([tabs([], null), tabs(["c"], "c")]);
        expect(state.promptGroup).toBe(0);
    });

    it("renumbers the groups when the left one closes", () => {
        const promptRight: GroupsState = { ...twoGroups, promptGroup: 1, activeGroup: 0 };
        expect(closeIn(promptRight, 0, ["a", "b"])).toEqual({
            groups: [tabs(["c"], "c")],
            activeGroup: 0,
            promptGroup: 0
        });
    });
});

describe("moveToGroup", () => {
    it("moves a tab to the other group, at a position", () => {
        const state = moveToGroup(twoGroups, "a", 0, 1, 0);
        expect(state.groups).toEqual([tabs(["b"], "b"), tabs(["a", "c"], "a")]);
        expect(state.activeGroup).toBe(1);
    });

    it("closes the group it leaves empty", () => {
        const state = moveToGroup(twoGroups, "c", 1, 0);
        expect(state.groups).toEqual([tabs(["a", "b", "c"], "c")]);
        expect(state.activeGroup).toBe(0);
    });

    it("splits when moved to a new group", () => {
        const state = moveToGroup(oneGroup, "a", 0, 1);
        expect(state.groups).toEqual([tabs(["b"], "b"), tabs(["a"], "a")]);
    });

    it("reorders within the same group", () => {
        expect(moveToGroup(oneGroup, "b", 0, 0, 0).groups[0].tabs).toEqual(["b", "a"]);
    });

    it("ignores a tab that isn't in the source group", () => {
        expect(moveToGroup(twoGroups, "zzz", 0, 1)).toBe(twoGroups);
    });
});

describe("movePrompt", () => {
    it("moves the Prompt tab to the other group and shows it there", () => {
        const state = movePrompt(twoGroups, 1);
        expect(state.promptGroup).toBe(1);
        expect(state.groups[1].activeTab).toBeNull();
        expect(state.groups[0].activeTab).toBe("b");
    });

    it("closes the old group if it had only the Prompt tab", () => {
        const promptAlone: GroupsState = {
            groups: [tabs([], null), tabs(["c"], "c")],
            activeGroup: 0,
            promptGroup: 0
        };
        expect(movePrompt(promptAlone, 1)).toEqual({
            groups: [tabs(["c"], null)],
            activeGroup: 0,
            promptGroup: 0
        });
    });

    it("can split off the Prompt tab into a new group", () => {
        const state = movePrompt(oneGroup, 1);
        expect(state.groups).toEqual([tabs(["a", "b"], "b"), tabs([], null)]);
        expect(state.promptGroup).toBe(1);
    });
});

describe("cycleIn", () => {
    it("skips the Prompt tab in the group without it", () => {
        const state: GroupsState = {
            ...twoGroups,
            groups: [tabs(["a"], "a"), tabs(["c", "d"], "d")]
        };
        expect(cycleIn(state, 1, 1).groups[1].activeTab).toBe("c");
    });

    it("includes the Prompt tab in its own group", () => {
        expect(cycleIn(oneGroup, 0, 1).groups[0].activeTab).toBeNull();
    });
});

describe("restoreGroups", () => {
    const exists = (path: string) => path !== "gone";

    it("drops files that no longer exist, and groups left empty", () => {
        const saved: GroupsState = {
            groups: [tabs(["a", "gone"], "gone", "gone"), tabs(["gone"], "gone")],
            activeGroup: 1,
            promptGroup: 0
        };
        expect(restoreGroups(saved, exists)).toEqual({
            groups: [tabs(["a"], "a")],
            activeGroup: 0,
            promptGroup: 0
        });
    });

    it("keeps the Prompt tab shown, and the group numbers in range", () => {
        const saved = {
            groups: [tabs(["a"], null)],
            activeGroup: 1,
            promptGroup: 1
        } as GroupsState;
        expect(restoreGroups(saved, exists)).toEqual({
            groups: [tabs(["a"], null)],
            activeGroup: 0,
            promptGroup: 0
        });
    });

    it("drops a comparison when either of its files is gone", () => {
        const saved: GroupsState = {
            groups: [tabs([compareTabId("a", "gone"), changesTabId("a")], null)],
            activeGroup: 0,
            promptGroup: 0
        };
        expect(restoreGroups(saved, exists).groups[0].tabs).toEqual([changesTabId("a")]);
    });

    it("falls back to one empty group for unreadable data", () => {
        expect(restoreGroups(undefined as unknown as GroupsState, exists)).toEqual(ONE_GROUP);
    });
});

describe("closeFile and renameFile", () => {
    const state: GroupsState = {
        groups: [
            tabs(["a", changesTabId("a"), compareTabId("a", "b")], "a"),
            tabs(["c", compareTabId("c", "a")], compareTabId("c", "a"))
        ],
        activeGroup: 1,
        promptGroup: 0
    };

    it("closes every tab showing a deleted file, and a group left empty", () => {
        expect(closeFile(state, "a")).toEqual({
            groups: [tabs([], null), tabs(["c"], "c")],
            activeGroup: 1,
            promptGroup: 0
        });
        expect(closeFile(twoGroups, "c").groups).toHaveLength(1);
    });

    it("renames tabs in place, and closes the old file's changes", () => {
        expect(renameFile(state, "a", "z")).toEqual({
            groups: [
                tabs(["z", compareTabId("z", "b")], "z"),
                tabs(["c", compareTabId("c", "z")], compareTabId("c", "z"))
            ],
            activeGroup: 1,
            promptGroup: 0
        });
    });

    it("points a renamed file's preview at its new name", () => {
        const preview: GroupsState = {
            groups: [tabs(["a.md", markdownTabId("a.md")], markdownTabId("a.md"))],
            activeGroup: 0,
            promptGroup: 0
        };
        expect(renameFile(preview, "a.md", "b.md").groups[0]).toEqual(
            tabs(["b.md", markdownTabId("b.md")], markdownTabId("b.md"))
        );
    });
});

describe("recent and closed tabs", () => {
    it("puts the shown tab first, and forgets closed ones", () => {
        let recent = updateRecent([], oneGroup);
        expect(recent).toEqual([["b"]]);
        recent = updateRecent(recent, openIn(oneGroup, 0, "a"));
        expect(recent).toEqual([["a", "b"]]);
        recent = updateRecent(recent, showPromptTab(openIn(oneGroup, 0, "a")));
        expect(recent).toEqual([[null, "a", "b"]]);
        recent = updateRecent(recent, closeIn(showPromptTab(oneGroup), 0, ["a"]));
        expect(recent).toEqual([[null, "b"]]);
    });

    it("finds tabs that closed, with their place, but not tabs moved to the other group", () => {
        expect(closedTabs(twoGroups, closeIn(twoGroups, 0, ["a"]))).toEqual([
            { id: "a", group: 0, index: 0 }
        ]);
        expect(closedTabs(twoGroups, moveToGroup(twoGroups, "c", 1, 0))).toEqual([]);
        expect(closedTabs(twoGroups, closeIn(twoGroups, 1, ["c"]))).toEqual([
            { id: "c", group: 1, index: 0 }
        ]);
    });
});

describe("other helpers", () => {
    it("shows the Prompt tab and makes its group active", () => {
        const state = showPromptTab(twoGroups);
        expect(state.activeGroup).toBe(0);
        expect(state.groups[0].activeTab).toBeNull();
    });

    it("pins a temporary tab in any group", () => {
        const state: GroupsState = {
            ...twoGroups,
            groups: [tabs(["a"], "a"), tabs(["c"], "c", "c")]
        };
        expect(pinEverywhere(state, "c").groups[1].previewTab).toBeNull();
        expect(pinEverywhere(state, "zzz")).toBe(state);
    });

    it("lists files open in any group once", () => {
        const state = splitRight(oneGroup, "b");
        expect([...openPaths(state)]).toEqual(["a", "b"]);
    });

    it("counts both files of a comparison as open", () => {
        const state = openIn(oneGroup, 0, compareTabId("c", "d"));
        expect([...openPaths(state)]).toEqual(["a", "b", "c", "d"]);
    });
});
