// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { restorePrompt, usePromptStore } from "./prompt-store";

const KEY = "codepiler_prompt";
const defaults = usePromptStore.getInitialState();

/** Loads `stored` the way a page load would read it from localStorage. */
async function load(stored: unknown) {
    localStorage.setItem(KEY, typeof stored === "string" ? stored : JSON.stringify(stored));
    await usePromptStore.persist.rehydrate();
}

beforeEach(() => {
    localStorage.clear();
    usePromptStore.setState(defaults, true);
});

describe("saved prompt settings", () => {
    it("loads settings saved before they had a version", async () => {
        const saved = {
            format: "xml",
            modelName: "GPT-5",
            systemPrompt: "Be brief.",
            systemLabel: "Brief",
            task: "Review",
            taskLabel: null,
            includeTree: true
        };
        await load({ state: saved, version: 0 });

        expect(usePromptStore.getState()).toMatchObject(saved);
        expect(JSON.parse(localStorage.getItem(KEY)!).version).toBe(1);
    });

    it("falls back to the default for each value no longer valid", async () => {
        await load({ state: { format: "yaml", task: "Review", includeTree: "yes" }, version: 1 });

        const state = usePromptStore.getState();
        expect(state.format).toBe(defaults.format);
        expect(state.includeTree).toBe(defaults.includeTree);
        expect(state.task).toBe("Review");
    });

    it("keeps the defaults when storage holds something unreadable", async () => {
        await load("{not json");
        expect(usePromptStore.getState()).toMatchObject(defaults);
    });
});

describe("restorePrompt", () => {
    it("restores a session's valid settings and skips the rest", () => {
        usePromptStore.setState({ task: "Current", format: "json" });
        restorePrompt({ format: "csv", task: "From session", taskLabel: 5 });

        const state = usePromptStore.getState();
        expect(state.task).toBe("From session");
        expect(state.format).toBe("json");
        expect(state.taskLabel).toBe(defaults.taskLabel);
    });
});
