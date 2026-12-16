import { describe, expect, it } from "vitest";
import { findModelPreset, findModels, MODEL_PRESETS } from "./models";

describe("findModels", () => {
    it("finds a model by a unique part of its name, ignoring case", () => {
        expect(findModels("opus").map((m) => m.name)).toEqual(["Claude Opus 5.5"]);
    });

    it("prefers an exact name", () => {
        expect(findModels("CLAUDE OPUS 5.5").map((m) => m.name)).toEqual(["Claude Opus 5.5"]);
    });

    it("lists every model a common part matches", () => {
        expect(findModels("claude").length).toBeGreaterThan(1);
    });

    it("finds nothing for an unknown name, an empty one or No limit", () => {
        expect(findModels("nothing")).toEqual([]);
        expect(findModels("  ")).toEqual([]);
        expect(findModels("no limit")).toEqual([]);
    });
});

describe("findModelPreset", () => {
    it("falls back to No limit for an unknown name", () => {
        expect(findModelPreset("Gone 1.0")).toBe(MODEL_PRESETS[0]);
        expect(findModelPreset("Qwen 3.5").limit).toBe(262_144);
    });
});
