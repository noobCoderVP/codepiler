import { beforeEach, describe, expect, it } from "vitest";
import { useSelectionStore } from "./selection-store";

const store = () => useSelectionStore.getState();

beforeEach(() => store().setInitialSelection(["a", "b"]));

describe("line ranges", () => {
    it("selects a file when part of it is added", () => {
        store().setRange("c", { start: 1, end: 5 });
        expect(store().selected.has("c")).toBe(true);
        expect(store().ranges).toEqual({ c: { start: 1, end: 5 } });
    });

    it("drops the range of a file taken out of the prompt, by any means", () => {
        store().setRange("a", { start: 1, end: 2 });
        store().setRange("b", { start: 3, end: 4 });

        store().toggle("a");
        expect(store().ranges).toEqual({ b: { start: 3, end: 4 } });
        store().deselectMany(["b"]);
        expect(store().ranges).toEqual({});
    });

    it("keeps ranges when other files change", () => {
        store().setRange("a", { start: 1, end: 2 });
        store().selectMany(["x", "y"]);
        store().toggle("b");
        expect(store().ranges).toEqual({ a: { start: 1, end: 2 } });
    });

    it("goes back to the whole file, and starts with none for a new selection", () => {
        store().setRange("a", { start: 1, end: 2 });
        store().clearRange("a");
        expect(store().ranges).toEqual({});
        expect(store().selected.has("a")).toBe(true);

        store().setRange("a", { start: 1, end: 2 });
        store().setInitialSelection(["a"]);
        expect(store().ranges).toEqual({});
    });

    it("restores only ranges of selected files", () => {
        store().setRanges({ a: { start: 1, end: 1 }, zzz: { start: 1, end: 1 } });
        expect(store().ranges).toEqual({ a: { start: 1, end: 1 } });
    });
});
