import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { ONE_GROUP } from "./editor-groups";
import {
    clearWorkspace,
    loadWorkspace,
    ProjectRecord,
    resetWorkspaceDb,
    saveProject,
    saveState,
    StateRecord
} from "./workspace-db";

const project = (path: string): ProjectRecord => ({
    id: "project",
    files: [{ path, content: "x", size: 1 }],
    tokenMap: { [path]: 1 },
    savedAt: 1
});

const state = (edits: Record<string, string> = {}): StateRecord => ({
    id: "state",
    edits,
    selected: [],
    groups: ONE_GROUP,
    viewStates: {},
    savedAt: 1
});

beforeEach(() => {
    indexedDB = new IDBFactory();
    resetWorkspaceDb();
});

describe("workspace storage", () => {
    it("has nothing to restore at first", async () => {
        expect(await loadWorkspace()).toBeNull();
    });

    it("keeps a project with its state, and updates the state alone", async () => {
        expect(await saveProject(project("a.ts"), state())).toBe(true);
        expect(await saveState(state({ "a.ts": "edited" }))).toBe(true);

        const saved = await loadWorkspace();
        expect(saved?.project.files.map((f) => f.path)).toEqual(["a.ts"]);
        expect(saved?.state?.edits).toEqual({ "a.ts": "edited" });
    });

    it("replaces the old project and its edits when another is saved", async () => {
        await saveProject(project("a.ts"), state({ "a.ts": "edited" }));
        await saveProject(project("b.ts"), state());

        const saved = await loadWorkspace();
        expect(saved?.project.files[0].path).toBe("b.ts");
        expect(saved?.state?.edits).toEqual({});
    });

    it("ignores a state with no project, and forgets everything when cleared", async () => {
        await saveState(state());
        expect(await loadWorkspace()).toBeNull();

        await saveProject(project("a.ts"), state());
        await clearWorkspace();
        expect(await loadWorkspace()).toBeNull();
    });
});
