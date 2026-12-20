// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/token-count", () => ({
    countTokensBatch: async (texts: string[]) => texts.map((text) => text.length)
}));

import { listChanges } from "@/lib/workspace-changes";
import { editFile, flushEdits, openFile, resetEditor, useEditorStore } from "./editor-store";
import { addFiles, deleteFile, renameFile } from "./file-actions";
import { useRepoStore } from "./repo-store";
import { useSelectionStore } from "./selection-store";
import { useToastStore } from "./toast-store";

const file = (path: string, content: string) => ({ path, content, size: content.length });
const paths = () => useRepoStore.getState().files.map((f) => f.path);
const changes = () => {
    const { originals, created, deleted } = useEditorStore.getState();
    return listChanges(useRepoStore.getState().files, { originals, created, deleted });
};

beforeEach(() => {
    useRepoStore.getState().setRepo([file("app/a.ts", "a1"), file("app/b.ts", "b1")], {
        "app/a.ts": 2,
        "app/b.ts": 2
    });
    resetEditor();
    useSelectionStore.getState().setInitialSelection([]);
});

describe("file actions", () => {
    it("adds a file to the project, the prompt and a tab, and counts it", async () => {
        addFiles([{ path: "app/notes.md", content: "hello" }]);
        expect(paths()).toEqual(["app/a.ts", "app/b.ts", "app/notes.md"]);
        expect(useSelectionStore.getState().selected.has("app/notes.md")).toBe(true);
        expect(useEditorStore.getState().activeTab).toBe("app/notes.md");
        expect(changes()).toEqual([{ type: "add", path: "app/notes.md", after: "hello" }]);
        await vi.waitFor(() => expect(useRepoStore.getState().tokenMap["app/notes.md"]).toBe(5));

        // editing a new file keeps it new, not edited
        editFile("app/notes.md", "hello!");
        flushEdits();
        expect(useEditorStore.getState().originals).toEqual({});
    });

    it("renames in place, keeping the selection, its lines and the tab", () => {
        useSelectionStore.getState().setRange("app/a.ts", { start: 1, end: 1 });
        openFile("app/b.ts", { pin: true });
        openFile("app/a.ts", { pin: true });
        editFile("app/a.ts", "a2");

        renameFile("app/a.ts", "app/lib/a.ts");
        expect(paths()).toEqual(["app/lib/a.ts", "app/b.ts"]);
        expect(useRepoStore.getState().files[0].content).toBe("a2");
        expect(useSelectionStore.getState().ranges).toEqual({
            "app/lib/a.ts": { start: 1, end: 1 }
        });
        expect(useEditorStore.getState().tabs).toEqual(["app/b.ts", "app/lib/a.ts"]);
        expect(useEditorStore.getState().activeTab).toBe("app/lib/a.ts");
        expect(useRepoStore.getState().tree[0].filePaths).toContain("app/lib/a.ts");
        expect(changes()).toEqual([
            { type: "delete", path: "app/a.ts", before: "a1" },
            { type: "add", path: "app/lib/a.ts", after: "a2" }
        ]);
    });

    it("deletes an edited file, keeping its imported text for the patch, and undoes it", () => {
        useSelectionStore.getState().selectMany(["app/b.ts"]);
        openFile("app/b.ts", { pin: true });
        editFile("app/b.ts", "b2");

        deleteFile("app/b.ts");
        expect(paths()).toEqual(["app/a.ts"]);
        expect(useSelectionStore.getState().selected.has("app/b.ts")).toBe(false);
        expect(useEditorStore.getState().tabs).toEqual([]);
        expect(useRepoStore.getState().tokenMap).not.toHaveProperty("app/b.ts");
        expect(changes()).toEqual([{ type: "delete", path: "app/b.ts", before: "b1" }]);

        const undo = useToastStore.getState().toasts.at(-1)?.actions?.[0];
        expect(undo?.label).toBe("Undo");
        if (undo && "onClick" in undo) undo.onClick();
        expect(useRepoStore.getState().files.find((f) => f.path === "app/b.ts")?.content).toBe(
            "b2"
        );
        expect(useSelectionStore.getState().selected.has("app/b.ts")).toBe(true);
        expect(changes()).toEqual([
            { type: "modify", path: "app/b.ts", before: "b1", after: "b2" }
        ]);
    });

    it("leaves no trace of a new file deleted again", () => {
        addFiles([{ path: "app/tmp.md", content: "x" }]);
        deleteFile("app/tmp.md");
        expect(changes()).toEqual([]);
        expect(paths()).toEqual(["app/a.ts", "app/b.ts"]);
    });
});

describe("renaming right after an edit", () => {
    it("counts the edited text for the new path", async () => {
        openFile("app/a.ts");
        editFile("app/a.ts", "much longer");
        renameFile("app/a.ts", "app/c.ts");
        await vi.waitFor(() =>
            expect(useRepoStore.getState().tokenMap["app/c.ts"]).toBe("much longer".length)
        );
    });
});
