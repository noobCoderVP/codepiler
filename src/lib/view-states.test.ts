import { beforeEach, describe, expect, it, vi } from "vitest";
import {
    clearViewStates,
    getViewStates,
    onViewStateChange,
    rememberViewState,
    setRestoredViewStates,
    takeRestoredViewState
} from "./view-states";

beforeEach(clearViewStates);

describe("view states", () => {
    it("remembers the latest state of each file and tells listeners", () => {
        const listener = vi.fn();
        const stop = onViewStateChange(listener);

        rememberViewState("a.ts", { line: 1 });
        rememberViewState("a.ts", { line: 9 });
        rememberViewState("b.ts", null);

        expect(Object.fromEntries(getViewStates())).toEqual({ "a.ts": { line: 9 } });
        expect(listener).toHaveBeenCalledTimes(2);

        stop();
        rememberViewState("a.ts", { line: 3 });
        expect(listener).toHaveBeenCalledTimes(2);
    });

    it("gives a restored state once, then leaves the file to the editor", () => {
        setRestoredViewStates({ "a.ts": { line: 5 } });

        expect(getViewStates().get("a.ts")).toEqual({ line: 5 });
        expect(takeRestoredViewState("a.ts")).toEqual({ line: 5 });
        expect(takeRestoredViewState("a.ts")).toBeUndefined();
        // still kept, so it is saved again with the workspace
        expect(getViewStates().get("a.ts")).toEqual({ line: 5 });
    });

    it("forgets everything for a new project", () => {
        setRestoredViewStates({ "a.ts": { line: 5 } });
        rememberViewState("b.ts", { line: 2 });

        clearViewStates();

        expect(getViewStates().size).toBe(0);
        expect(takeRestoredViewState("a.ts")).toBeUndefined();
    });
});
