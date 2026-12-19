// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { MAX_FONT_SIZE, useUiStore } from "./ui-store";

const KEY = "codepiler_ui";
const defaults = useUiStore.getInitialState();

/** Loads `state` the way a page load would read it from localStorage. */
async function load(state: unknown, version: number) {
    localStorage.setItem(KEY, JSON.stringify({ state, version }));
    await useUiStore.persist.rehydrate();
}

beforeEach(() => {
    localStorage.clear();
    useUiStore.setState(defaults, true);
});

describe("saved interface settings", () => {
    it("loads settings saved before they had a version", async () => {
        const saved = { ...defaults, fontSize: 16, lineNumbers: "relative", tabSize: 2 };
        await load(saved, 0);
        expect(useUiStore.getState()).toMatchObject(saved);
    });

    it("falls back to the default for each value no longer valid", async () => {
        await load(
            { fontSize: MAX_FONT_SIZE + 1, lineNumbers: "interval", tabSize: "2", minimap: false },
            1
        );

        const state = useUiStore.getState();
        expect(state.fontSize).toBe(defaults.fontSize);
        expect(state.lineNumbers).toBe(defaults.lineNumbers);
        expect(state.tabSize).toBe(defaults.tabSize);
        expect(state.minimap).toBe(false);
    });
});
