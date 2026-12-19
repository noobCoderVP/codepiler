import { describe, expect, it } from "vitest";
import { getExtension, trimTrailingSlashes } from "./paths";

describe("getExtension", () => {
    it("lower-cases the extension and gives '' when there is none", () => {
        expect(getExtension("src/App.TSX")).toBe("tsx");
        expect(getExtension("src.d/Makefile")).toBe("");
    });
});

describe("trimTrailingSlashes", () => {
    it("removes only the slashes at the end", () => {
        expect(trimTrailingSlashes("a/b///")).toBe("a/b");
        expect(trimTrailingSlashes("a//b")).toBe("a//b");
        expect(trimTrailingSlashes("///")).toBe("");
        expect(trimTrailingSlashes("")).toBe("");
    });

    it("handles a long run of slashes quickly", () => {
        const path = `a${"/".repeat(200_000)}b`;
        expect(trimTrailingSlashes(path)).toBe(path);
    });
});
