import { describe, expect, it } from "vitest";
import { parseSavedLayout } from "./saved-layout";

const ids = ["explorer", "prompt"];

describe("parseSavedLayout", () => {
    it("returns saved sizes that fit the panels, in the panels' order", () => {
        const layout = parseSavedLayout('{"prompt":80,"explorer":20}', ids);
        expect(layout).toEqual({ explorer: 20, prompt: 80 });
        expect(Object.keys(layout!)).toEqual(ids);
    });

    it("rejects layouts for other panels", () => {
        expect(parseSavedLayout('{"explorer":20}', ids)).toBeNull();
        expect(parseSavedLayout('{"explorer":20,"prompt":70,"preview":10}', ids)).toBeNull();
        expect(parseSavedLayout('{"files":20,"prompt":80}', ids)).toBeNull();
    });

    it("rejects sizes that aren't percentages", () => {
        expect(parseSavedLayout('{"explorer":"20","prompt":80}', ids)).toBeNull();
        expect(parseSavedLayout('{"explorer":-5,"prompt":105}', ids)).toBeNull();
        expect(parseSavedLayout('{"explorer":null,"prompt":80}', ids)).toBeNull();
    });

    it("rejects nothing saved, unreadable JSON and other shapes", () => {
        for (const json of [null, "", "{oops", "null", "[20,80]", "42"]) {
            expect(parseSavedLayout(json, ids)).toBeNull();
        }
    });
});
