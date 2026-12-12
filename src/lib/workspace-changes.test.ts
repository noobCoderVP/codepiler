import { describe, expect, it } from "vitest";
import { Changes, listChanges, NO_CHANGES, trackAdd, trackRemove } from "./workspace-changes";

const file = (path: string, content: string) => ({ path, content, size: content.length });

describe("trackRemove and trackAdd", () => {
    it("remembers the imported text of a removed file, also when it was edited", () => {
        expect(trackRemove(NO_CHANGES, "a", "now").deleted).toEqual({ a: "now" });

        const edited: Changes = { ...NO_CHANGES, originals: { a: "before" } };
        const removed = trackRemove(edited, "a", "after");
        expect(removed.deleted).toEqual({ a: "before" });
        expect(removed.originals).toEqual({});
    });

    it("leaves no trace of a new file that is removed again", () => {
        const added = trackAdd(NO_CHANGES, "notes.md", "hi");
        expect([...added.created]).toEqual(["notes.md"]);
        const removed = trackRemove(added, "notes.md", "hi");
        expect(removed.created.size).toBe(0);
        expect(removed.deleted).toEqual({});
    });

    it("brings a removed file back as unedited, or edited when its text differs", () => {
        const removed = trackRemove(NO_CHANGES, "a", "same");
        expect(trackAdd(removed, "a", "same")).toEqual({ ...NO_CHANGES, created: new Set() });
        expect(trackAdd(removed, "a", "other").originals).toEqual({ a: "same" });
    });

    it("records a rename as a delete and an add", () => {
        const renamed = trackAdd(trackRemove(NO_CHANGES, "a", "x"), "b", "x");
        expect(renamed.deleted).toEqual({ a: "x" });
        expect([...renamed.created]).toEqual(["b"]);
    });
});

describe("listChanges", () => {
    it("lists added, modified and deleted files by path", () => {
        const changes: Changes = {
            originals: { "r/b.ts": "old" },
            created: new Set(["r/c.ts"]),
            deleted: { "r/a.ts": "gone" }
        };
        const files = [file("r/b.ts", "new"), file("r/c.ts", "made"), file("r/d.ts", "same")];
        expect(listChanges(files, changes)).toEqual([
            { type: "delete", path: "r/a.ts", before: "gone" },
            { type: "modify", path: "r/b.ts", before: "old", after: "new" },
            { type: "add", path: "r/c.ts", after: "made" }
        ]);
    });
});
