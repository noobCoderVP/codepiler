import { describe, expect, it } from "vitest";
import { formatBytes, formatTokenCount, parseTokenAmount } from "./token-utils";

describe("rounded unit boundaries", () => {
    it.each<[number, string, string]>([
        [0, "0", "0 B"],
        [999, "999", "999 B"],
        [1_000, "1.0K", "1.0 KB"],
        [12_345, "12.3K", "12.3 KB"],
        [999_949, "999.9K", "999.9 KB"],
        [999_950, "1.0M", "1.0 MB"],
        [999_999, "1.0M", "1.0 MB"],
        [1_000_000, "1.0M", "1.0 MB"],
        [1_200_000, "1.2M", "1.2 MB"]
    ])("formats %i after rounding", (value, tokens, bytes) => {
        expect(formatTokenCount(value)).toBe(tokens);
        expect(formatBytes(value)).toBe(bytes);
    });
});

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
