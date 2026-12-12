import { describe, expect, it } from "vitest";
import { describeLines, selectionLines } from "./line-range";

const sel = (
    startLineNumber: number,
    startColumn: number,
    endLineNumber: number,
    endColumn: number
) => ({
    startLineNumber,
    startColumn,
    endLineNumber,
    endColumn
});

describe("selectionLines", () => {
    it("covers every line the selection touches", () => {
        expect(selectionLines(sel(10, 4, 50, 2))).toEqual({ start: 10, end: 50 });
    });

    it("leaves out a last line the selection only reaches the start of", () => {
        expect(selectionLines(sel(10, 1, 13, 1))).toEqual({ start: 10, end: 12 });
    });

    it("keeps a single line, even an empty selection on it", () => {
        expect(selectionLines(sel(7, 1, 7, 1))).toEqual({ start: 7, end: 7 });
    });
});

describe("describeLines", () => {
    it("names one line or a span", () => {
        expect(describeLines({ start: 7, end: 7 })).toBe("line 7");
        expect(describeLines({ start: 10, end: 50 })).toBe("lines 10–50");
    });
});
