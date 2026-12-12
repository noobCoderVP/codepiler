import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/token-count", () => ({
    countTokensBatch: async (texts: string[]) => texts.map((text) => text.length)
}));

import {
    closeOtherTabs,
    closeTabsToRight,
    editFile,
    flushEdits,
    openFile,
    resetEditor,
    showPrompt,
    useEditorStore
} from "./editor-store";
import { useRepoStore } from "./repo-store";
import { useViewerStore } from "./viewer-store";

const file = (path: string, content: string) => ({ path, content, size: content.length });

beforeEach(() => {
    vi.useFakeTimers();
    resetEditor();
    useRepoStore
        .getState()
        .setRepo([file("app/a.ts", "const a = 1;"), file("app/b.ts", "const b = 2;")], {
            "app/a.ts": 5,
            "app/b.ts": 5
        });
});

afterEach(() => vi.useRealTimers());

const content = (path: string) =>
    useRepoStore.getState().files.find((f) => f.path === path)?.content;

describe("editing a file", () => {
    it("reaches the project after a pause, and keeps its tab open", () => {
        openFile("app/a.ts");
        editFile("app/a.ts", "const a = 10;");

        expect(useEditorStore.getState().previewTab).toBeNull();
        expect(content("app/a.ts")).toBe("const a = 1;");

        vi.advanceTimersByTime(300);
        expect(content("app/a.ts")).toBe("const a = 10;");
        expect(useEditorStore.getState().originals).toEqual({ "app/a.ts": "const a = 1;" });
    });

    it("is applied at once by flushEdits, with only the last of quick edits kept", () => {
        editFile("app/a.ts", "x");
        editFile("app/a.ts", "xy");
        flushEdits();

        expect(content("app/a.ts")).toBe("xy");
        vi.advanceTimersByTime(300);
        expect(content("app/a.ts")).toBe("xy");
    });

    it("recounts the file's tokens", async () => {
        editFile("app/a.ts", "const a = 100;");
        flushEdits();
        await vi.waitFor(() => expect(useRepoStore.getState().tokenMap["app/a.ts"]).toBe(14));
    });

    it("counts as unedited again once typed back to the original", () => {
        editFile("app/a.ts", "changed");
        flushEdits();
        editFile("app/a.ts", "const a = 1;");
        flushEdits();

        expect(useEditorStore.getState().originals).toEqual({});
    });

    it("is dropped when another project opens before it is applied", () => {
        editFile("app/a.ts", "late edit");
        resetEditor();
        vi.advanceTimersByTime(300);

        expect(content("app/a.ts")).toBe("const a = 1;");
    });
});

describe("tab actions", () => {
    it("closes the other tabs and shows the one kept", () => {
        openFile("app/a.ts", { pin: true });
        openFile("app/b.ts", { pin: true });
        openFile("app/c.ts", { pin: true });
        closeOtherTabs("app/a.ts");

        expect(useEditorStore.getState()).toMatchObject({
            tabs: ["app/a.ts"],
            activeTab: "app/a.ts"
        });
    });

    it("closes the tabs to the right", () => {
        for (const path of ["app/a.ts", "app/b.ts", "app/c.ts"]) openFile(path, { pin: true });
        closeTabsToRight("app/a.ts");

        expect(useEditorStore.getState()).toMatchObject({
            tabs: ["app/a.ts"],
            activeTab: "app/a.ts"
        });
    });

    it("shows the prompt scrolled to a file", () => {
        openFile("app/a.ts");
        showPrompt("app/b.ts");

        expect(useEditorStore.getState().activeTab).toBeNull();
        expect(useViewerStore.getState().activePath).toBe("app/b.ts");
    });
});
