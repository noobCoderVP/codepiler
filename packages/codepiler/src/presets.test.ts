import { describe, expect, it } from "vitest";
import { closestPreset, getPreset, SYSTEM_PRESETS, TASK_PRESETS } from "./presets";

describe("presets", () => {
    it("finds both kinds by slug", () => {
        expect(getPreset("python")).toMatchObject({ kind: "system", slug: "python" });
        const review = getPreset("code-review")!;
        expect(review.kind).toBe("task");
        expect(review.prompt).toBe(TASK_PRESETS.find((p) => p.slug === "code-review")!.prompt);
        expect(getPreset("nope")).toBeNull();
    });

    it("has the app's 12 system and 18 task presets", () => {
        expect(SYSTEM_PRESETS).toHaveLength(12);
        expect(TASK_PRESETS).toHaveLength(18);
    });

    it("suggests the closest slug for a typo, and nothing for a different word", () => {
        expect(closestPreset("code-reveiw")).toBe("code-review");
        expect(closestPreset("code-reveiw", "task")).toBe("code-review");
        expect(closestPreset("code-reveiw", "system")).toBeNull();
        expect(closestPreset("pyhton", "system")).toBe("python");
        expect(closestPreset("xyz")).toBeNull();
    });
});
