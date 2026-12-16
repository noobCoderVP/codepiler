import { describe, expect, it } from "vitest";
import { CodepilerError } from "./errors";
import { checkOptions, Format, PileOptions, resolveModel } from "./options";

const fails = (options: PileOptions) => {
    try {
        checkOptions(options);
    } catch (error) {
        expect(error).toBeInstanceOf(CodepilerError);
        return (error as CodepilerError).code;
    }
    return null;
};

describe("checkOptions", () => {
    it.each<[string, PileOptions]>([
        ["an unknown format", { format: "yaml" as Format }],
        ["negative deps", { deps: -1 }],
        ["fractional dependents", { dependents: 1.5 }],
        ["a negative token limit", { minTokens: -5 }],
        ["min above max", { minTokens: 10, maxTokens: 5 }],
        ["a range starting at 0", { ranges: { "a.ts": { start: 0, end: 2 } } }],
        ["a range ending before it starts", { ranges: { "a.ts": { start: 5, end: 2 } } }],
        ["an invalid regex", { grep: { query: "(", regex: true } }],
        ["an empty search", { grep: "" }],
        ["a zero budget", { budget: 0 }],
        ["a negative file size", { maxFileSize: -1 }]
    ])("rejects %s", (_, options) => {
        expect(fails(options)).toBe("BAD_OPTION");
    });

    it("rejects an unknown or ambiguous model, unless a budget wins", () => {
        expect(fails({ model: "nothing" })).toBe("UNKNOWN_MODEL");
        expect(fails({ model: "claude" })).toBe("UNKNOWN_MODEL");
        expect(fails({ model: "nothing", budget: 10 })).toBeNull();
    });

    it("accepts good options", () => {
        expect(
            fails({
                format: "xml",
                deps: 0,
                minTokens: 0,
                maxTokens: 0,
                ranges: { "a.ts": { start: 3, end: 3 } },
                grep: { query: "a+", regex: true },
                model: "opus"
            })
        ).toBeNull();
    });
});

describe("resolveModel", () => {
    it("lists the matches of an ambiguous name", () => {
        expect(() => resolveModel("gemini")).toThrow(/Gemini 4 Neon, Gemini 4 Hydrogen/);
        expect(resolveModel("qwen")).toEqual({ name: "Qwen 3.5", limit: 262_144 });
    });
});
