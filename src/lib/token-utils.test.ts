import { describe, expect, it } from "vitest";
import { formatTokenCount, parseTokenAmount } from "./token-utils";

describe("parseTokenAmount", () => {
    it("parses plain numbers and k/m suffixes", () => {
        expect(parseTokenAmount("5000")).toBe(5000);
        expect(parseTokenAmount("12,000")).toBe(12000);
        expect(parseTokenAmount("1.5K")).toBe(1500);
        expect(parseTokenAmount("2m")).toBe(2_000_000);
    });

    it("treats empty input as no limit and junk as NaN", () => {
        expect(parseTokenAmount("  ")).toBeNull();
        expect(parseTokenAmount("abc")).toBeNaN();
    });
});

describe("formatTokenCount", () => {
    it("abbreviates thousands and millions", () => {
        expect(formatTokenCount(950)).toBe("950");
        expect(formatTokenCount(12_345)).toBe("12.3K");
        expect(formatTokenCount(1_200_000)).toBe("1.2M");
    });
});
