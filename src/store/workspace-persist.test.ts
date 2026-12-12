// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/token-count", () => ({
    countTokensBatch: async (texts: string[]) => texts.map((text) => text.length)
}));

import { resetWorkspaceDb } from "@/lib/workspace-db";
import {
    editFile,
    flushEdits,
    openFile,
    resetEditor,
    splitRight,
    useEditorStore
} from "./editor-store";
import { addFiles, deleteFile, renameFile } from "./file-actions";
import { useRepoStore } from "./repo-store";
import { useSelectionStore } from "./selection-store";
import { restoreWorkspace, startOver, startWorkspacePersistence } from "./workspace-persist";

const file = (path: string, content: string) => ({ path, content, size: content.length });

/** What a reload does to the in-memory stores. */
function reload() {
    resetEditor();
    useRepoStore.setState({ files: [], tree: [], tokenMap: {}, repoName: null, loading: false });
    useSelectionStore.getState().setInitialSelection([]);
}

let stop: () => void;

beforeEach(() => {
    indexedDB = new IDBFactory();
    resetWorkspaceDb();
    reload();
    stop = startWorkspacePersistence();
});

afterEach(() => stop());

/** Lets the debounced save run and finish. */
async function settle() {
    await new Promise((resolve) => setTimeout(resolve, 1100));
    await new Promise((resolve) => setTimeout(resolve, 50));
}

function importProject() {
    useRepoStore
        .getState()
        .setRepo([file("app/a.ts", "const a = 1;"), file("app/b.ts", "const b = 2;")], {
            "app/a.ts": 5,
            "app/b.ts": 5
        });
    resetEditor();
}

const content = (path: string) =>
    useRepoStore.getState().files.find((f) => f.path === path)?.content;

describe("workspace persistence", () => {
    it("restores nothing when nothing was saved", async () => {
        expect(await restoreWorkspace()).toBe(false);
    });

    it("brings back the project, edits, selection and tabs after a reload", async () => {
        importProject();
        useSelectionStore.getState().setInitialSelection(["app/b.ts"]);
        useSelectionStore.getState().setRange("app/b.ts", { start: 1, end: 1 });
        openFile("app/a.ts", { pin: true });
        splitRight();
        editFile("app/a.ts", "const a = 42;");
        flushEdits();
        await settle();

        reload();
        expect(await restoreWorkspace()).toBe(true);

        expect(content("app/a.ts")).toBe("const a = 42;");
        expect(useEditorStore.getState().originals).toEqual({ "app/a.ts": "const a = 1;" });
        expect([...useSelectionStore.getState().selected]).toEqual(["app/b.ts"]);
        expect(useSelectionStore.getState().ranges).toEqual({ "app/b.ts": { start: 1, end: 1 } });
        expect(useEditorStore.getState().groups.map((g) => g.tabs)).toEqual([
            ["app/a.ts"],
            ["app/a.ts"]
        ]);
        await vi.waitFor(() => expect(useRepoStore.getState().tokenMap["app/a.ts"]).toBe(13));
    }, 10_000);

    it("brings back files added, renamed and deleted since the import", async () => {
        importProject();
        addFiles([{ path: "app/notes.md", content: "notes" }]);
        renameFile("app/a.ts", "app/lib/a.ts");
        deleteFile("app/b.ts");
        await settle();

        reload();
        expect(await restoreWorkspace()).toBe(true);

        expect(useRepoStore.getState().files.map((f) => f.path)).toEqual([
            "app/notes.md",
            "app/lib/a.ts"
        ]);
        const { created, deleted, groups } = useEditorStore.getState();
        expect([...created].sort()).toEqual(["app/lib/a.ts", "app/notes.md"]);
        expect(deleted).toEqual({ "app/a.ts": "const a = 1;", "app/b.ts": "const b = 2;" });
        expect(groups[0].tabs).toEqual(["app/notes.md"]);
        expect([...useSelectionStore.getState().selected]).toEqual(["app/notes.md"]);
        await vi.waitFor(() => expect(useRepoStore.getState().tokenMap["app/notes.md"]).toBe(5));
    }, 10_000);

    it("keeps only the newest project", async () => {
        importProject();
        editFile("app/a.ts", "edited");
        flushEdits();
        await settle();

        useRepoStore.getState().setRepo([file("other/c.ts", "c")], { "other/c.ts": 1 });
        resetEditor();
        await settle();

        reload();
        await restoreWorkspace();
        expect(useRepoStore.getState().files.map((f) => f.path)).toEqual(["other/c.ts"]);
        expect(useEditorStore.getState().originals).toEqual({});
    }, 10_000);

    it("doesn't replace a project opened before the restore finished", async () => {
        importProject();
        await settle();

        reload();
        useRepoStore.getState().setRepo([file("new/x.ts", "x")], {});
        expect(await restoreWorkspace()).toBe(false);
        expect(useRepoStore.getState().files.map((f) => f.path)).toEqual(["new/x.ts"]);
    }, 10_000);

    it("starts over: closes the project and forgets it", async () => {
        importProject();
        await settle();
        await startOver();

        expect(useRepoStore.getState().files).toEqual([]);
        reload();
        expect(await restoreWorkspace()).toBe(false);
    }, 10_000);
});
