import { describe, expect, it } from "vitest";
import {
    closeTabs,
    cycleTab,
    moveTab,
    NO_TABS,
    openTab,
    pinTab,
    TabState,
    changesTabId,
    compareTabId,
    isMarkdown,
    markdownTabId,
    parseTabId,
    tabFile,
    tabLabels,
    tabPaths
} from "./tabs";

const state = (tabs: string[], activeTab: string | null, previewTab: string | null = null) =>
    ({ tabs, activeTab, previewTab }) satisfies TabState;

describe("openTab", () => {
    it("opens a first file as a temporary tab", () => {
        expect(openTab(NO_TABS, "a")).toEqual(state(["a"], "a", "a"));
    });

    it("replaces the temporary tab in place", () => {
        expect(openTab(state(["a", "b", "c"], "c", "b"), "d")).toEqual(
            state(["a", "d", "c"], "d", "d")
        );
    });

    it("opens next to the active tab when there is no temporary tab", () => {
        expect(openTab(state(["a", "b", "c"], "a"), "d", true)).toEqual(
            state(["a", "d", "b", "c"], "d")
        );
    });

    it("opens at the end while the Prompt tab is shown", () => {
        expect(openTab(state(["a", "b"], null), "c", true)).toEqual(state(["a", "b", "c"], "c"));
    });

    it("shows an open file instead of opening it twice", () => {
        expect(openTab(state(["a", "b"], "b", "b"), "a")).toEqual(state(["a", "b"], "a", "b"));
    });

    it("keeps an open temporary tab open when it is opened to stay", () => {
        expect(openTab(state(["a", "b"], "a", "b"), "b", true)).toEqual(state(["a", "b"], "b"));
    });

    it("replaces the temporary tab with a file opened to stay, as a double-click does", () => {
        expect(openTab(state(["a"], "a", "a"), "b", true)).toEqual(state(["b"], "b"));
    });
});

describe("pinTab", () => {
    it("keeps only the temporary tab", () => {
        expect(pinTab(state(["a"], "a", "a"), "a")).toEqual(state(["a"], "a"));
        const pinned = state(["a", "b"], "a", "b");
        expect(pinTab(pinned, "a")).toBe(pinned);
    });
});

describe("closeTabs", () => {
    it("shows the tab to the right of a closed active tab", () => {
        expect(closeTabs(state(["a", "b", "c"], "b"), ["b"])).toEqual(state(["a", "c"], "c"));
    });

    it("shows the tab to the left when the last tab closes", () => {
        expect(closeTabs(state(["a", "b", "c"], "c"), ["c"])).toEqual(state(["a", "b"], "b"));
    });

    it("goes back to the Prompt tab when no tab is left", () => {
        expect(closeTabs(state(["a"], "a", "a"), ["a"])).toEqual(NO_TABS);
    });

    it("keeps the active tab when another one closes", () => {
        expect(closeTabs(state(["a", "b"], "a", "b"), ["b"])).toEqual(state(["a"], "a"));
    });

    it("skips other closing tabs when choosing the next one", () => {
        expect(closeTabs(state(["a", "b", "c", "d"], "b"), ["b", "c"])).toEqual(
            state(["a", "d"], "d")
        );
        expect(closeTabs(state(["a", "b", "c", "d"], "c"), ["b", "c", "d"])).toEqual(
            state(["a"], "a")
        );
    });

    it("returns the same state when nothing closes", () => {
        const open = state(["a"], "a");
        expect(closeTabs(open, ["z"])).toBe(open);
    });
});

describe("moveTab", () => {
    it("moves a tab to a new position", () => {
        expect(moveTab(state(["a", "b", "c"], "a"), "a", 2).tabs).toEqual(["b", "c", "a"]);
        expect(moveTab(state(["a", "b", "c"], "a"), "c", 0).tabs).toEqual(["c", "a", "b"]);
    });

    it("clamps the position and ignores unknown tabs", () => {
        expect(moveTab(state(["a", "b"], "a"), "a", 9).tabs).toEqual(["b", "a"]);
        const open = state(["a", "b"], "a");
        expect(moveTab(open, "z", 0)).toBe(open);
        expect(moveTab(open, "a", 0)).toBe(open);
    });
});

describe("cycleTab", () => {
    it("steps through the Prompt tab and the file tabs, wrapping around", () => {
        const open = state(["a", "b"], null);
        expect(cycleTab(open, 1).activeTab).toBe("a");
        expect(cycleTab(open, -1).activeTab).toBe("b");
        expect(cycleTab(state(["a", "b"], "b"), 1).activeTab).toBeNull();
    });
});

describe("tabLabels", () => {
    it("labels a unique file with its name alone", () => {
        expect(tabLabels(["app/src/index.ts"])).toEqual({
            "app/src/index.ts": { name: "index.ts", detail: "" }
        });
    });

    it("adds as much of the folder as tells files with the same name apart", () => {
        expect(tabLabels(["app/src/a/index.ts", "app/src/b/index.ts", "app/README.md"])).toEqual({
            "app/src/a/index.ts": { name: "index.ts", detail: "…/a" },
            "app/src/b/index.ts": { name: "index.ts", detail: "…/b" },
            "app/README.md": { name: "README.md", detail: "" }
        });
        expect(tabLabels(["app/x/lib/util.ts", "app/y/lib/util.ts"])).toEqual({
            "app/x/lib/util.ts": { name: "util.ts", detail: "…/x/lib" },
            "app/y/lib/util.ts": { name: "util.ts", detail: "…/y/lib" }
        });
    });

    it("shows the whole folder when that's all there is", () => {
        expect(tabLabels(["app/index.ts", "app/src/index.ts"])).toEqual({
            "app/index.ts": { name: "index.ts", detail: "app" },
            "app/src/index.ts": { name: "index.ts", detail: "…/src" }
        });
    });
});

describe("tab ids", () => {
    it("reads back what each id was made from", () => {
        expect(parseTabId("src/a.ts")).toEqual({ kind: "file", path: "src/a.ts" });
        expect(parseTabId(changesTabId("src/a.ts"))).toEqual({ kind: "changes", path: "src/a.ts" });
        expect(parseTabId(compareTabId("a.ts", "lib/b.ts"))).toEqual({
            kind: "compare",
            left: "a.ts",
            right: "lib/b.ts"
        });
    });

    it("gives the files a tab shows, and the one it is about", () => {
        expect(tabPaths(compareTabId("a", "b"))).toEqual(["a", "b"]);
        expect(tabPaths(changesTabId("a"))).toEqual(["a"]);
        expect(tabFile(compareTabId("a", "b"))).toBe("b");
        expect(tabFile(changesTabId("a"))).toBe("a");
        expect(tabFile("a")).toBe("a");
        expect(tabFile(null)).toBeNull();
    });

    it("labels changes and comparisons by their files' names", () => {
        expect(tabLabels([changesTabId("src/a.ts"), compareTabId("x/a.ts", "y/b.ts")])).toEqual({
            [changesTabId("src/a.ts")]: { name: "a.ts", detail: "changes" },
            [compareTabId("x/a.ts", "y/b.ts")]: { name: "a.ts ↔ b.ts", detail: "" }
        });
    });

    it("makes Markdown previews of Markdown files", () => {
        expect(parseTabId(markdownTabId("docs/README.md"))).toEqual({
            kind: "markdown",
            path: "docs/README.md"
        });
        expect(tabPaths(markdownTabId("a.md"))).toEqual(["a.md"]);
        expect(tabLabels([markdownTabId("docs/README.md")])).toEqual({
            [markdownTabId("docs/README.md")]: { name: "README.md", detail: "preview" }
        });
        expect(["a.md", "b.MDX", "c.markdown", "d.ts", "md"].map(isMarkdown)).toEqual([
            true,
            true,
            true,
            false,
            false
        ]);
    });
});
