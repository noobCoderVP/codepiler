// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    closeTab,
    openFile,
    openMarkdownPreview,
    reopenClosedTab,
    resetEditor,
    showRecentTab,
    useEditorStore
} from "./editor-store";
import { markdownTabId } from "@/lib/tabs";
import { useRepoStore } from "./repo-store";

const file = (path: string) => ({ path, content: path, size: 1 });
const active = () => useEditorStore.getState().activeTab;

beforeEach(() => {
    vi.useFakeTimers();
    useRepoStore.getState().setRepo([file("a"), file("b"), file("c")], {});
    resetEditor();
    for (const path of ["a", "b", "c"]) openFile(path, { pin: true });
});

afterEach(() => vi.useRealTimers());

describe("recent tabs", () => {
    it("goes back to the last used tab, and further back on quick presses", () => {
        showRecentTab(1);
        expect(active()).toBe("b");
        showRecentTab(1);
        expect(active()).toBe("a");
        showRecentTab(-1);
        expect(active()).toBe("b");

        // after a pause, the tab arrived at counts as the latest
        vi.advanceTimersByTime(1000);
        showRecentTab(1);
        expect(active()).toBe("c");
    });

    it("counts the Prompt tab among the recent ones", () => {
        resetEditor();
        openFile("a", { pin: true });
        showRecentTab(1);
        expect(active()).toBeNull();
    });
});

describe("markdown preview", () => {
    it("opens the active Markdown file's preview in the other group, and nothing for code", () => {
        useRepoStore.getState().setRepo([file("README.md"), file("a.ts")], {});
        resetEditor();
        openFile("a.ts", { pin: true });
        openMarkdownPreview();
        expect(useEditorStore.getState().groups).toHaveLength(1);

        openFile("README.md", { pin: true });
        openMarkdownPreview();
        const { groups, activeGroup } = useEditorStore.getState();
        expect(groups[1]?.activeTab).toBe(markdownTabId("README.md"));
        expect(activeGroup).toBe(1);
    });
});

describe("reopen closed tab", () => {
    it("reopens the last closed tab where it was", () => {
        closeTab("b");
        closeTab("c");
        expect(reopenClosedTab()).toBe(true);
        expect(useEditorStore.getState().tabs).toEqual(["a", "c"]);
        expect(reopenClosedTab()).toBe(true);
        expect(useEditorStore.getState().tabs).toEqual(["a", "b", "c"]);
        expect(reopenClosedTab()).toBe(false);
    });

    it("skips tabs whose file is gone, and forgets tabs of an older project", () => {
        closeTab("b");
        useRepoStore.getState().removeFile("b");
        expect(reopenClosedTab()).toBe(false);

        closeTab("c");
        resetEditor();
        expect(reopenClosedTab()).toBe(false);
    });
});
