import { describe, expect, it } from "vitest";
import {
    buildMatcher,
    MAX_PER_FILE,
    MAX_TOTAL,
    SearchOptions,
    searchFiles,
    searchText
} from "./search-core";

const options = (query: string, rest: Partial<SearchOptions> = {}): SearchOptions => ({
    query,
    caseSensitive: false,
    wholeWord: false,
    regex: false,
    ...rest
});

const matcher = (query: string, rest: Partial<SearchOptions> = {}) => {
    const built = buildMatcher(options(query, rest));
    if (!(built instanceof RegExp)) throw new Error(built.error);
    return built;
};

const columns = (content: string, query: string, rest: Partial<SearchOptions> = {}) =>
    searchText(content, matcher(query, rest)).matches.map((m) => `${m.line}:${m.column}`);

describe("buildMatcher", () => {
    it("finds the text literally unless regex is on", () => {
        expect(columns("a.b axb", "a.b")).toEqual(["1:1"]);
        expect(columns("a.b axb", "a.b", { regex: true })).toEqual(["1:1", "1:5"]);
    });

    it("ignores case unless asked not to", () => {
        expect(columns("Todo todo", "todo")).toEqual(["1:1", "1:6"]);
        expect(columns("Todo todo", "todo", { caseSensitive: true })).toEqual(["1:6"]);
    });

    it("matches whole words only when asked", () => {
        expect(columns("todo todos", "todo", { wholeWord: true })).toEqual(["1:1"]);
    });

    it("reports a regex that doesn't parse", () => {
        expect(buildMatcher(options("(a", { regex: true }))).toHaveProperty("error");
    });
});

describe("searchText", () => {
    it("gives line, column and a preview with the match's place in it", () => {
        const [match] = searchText("first\n\tconst x = find(1);", matcher("find")).matches;
        expect(match).toMatchObject({ line: 2, column: 12, length: 4 });
        expect(match.preview.slice(match.previewStart, match.previewStart + 4)).toBe("find");
    });

    it("trims long lines around the match", () => {
        const line = `${"x".repeat(500)}needle${"y".repeat(500)}`;
        const [match] = searchText(line, matcher("needle")).matches;
        expect(match.preview.length).toBeLessThanOrEqual(161);
        expect(match.preview.startsWith("…")).toBe(true);
        expect(match.preview.slice(match.previewStart, match.previewStart + 6)).toBe("needle");
    });

    it("doesn't loop on a pattern that can match nothing", () => {
        expect(searchText("aab", matcher("a*", { regex: true })).count).toBe(1);
    });

    it("leaves the carriage return of CRLF files out of matches", () => {
        expect(columns("end\r\nend\r\n", "d$", { regex: true })).toEqual(["1:3", "2:3"]);
    });
});

describe("searchFiles", () => {
    it("lists only files with matches, with the total", () => {
        const result = searchFiles(
            [
                { path: "a", content: "x x" },
                { path: "b", content: "none" },
                { path: "c", content: "x" }
            ],
            matcher("x")
        );
        expect(result.files.map((f) => f.path)).toEqual(["a", "c"]);
        expect(result).toMatchObject({ total: 3, truncated: false });
    });

    it("keeps within the limits and says so", () => {
        const many = "x\n".repeat(MAX_PER_FILE + 10);
        const files = Array.from({ length: MAX_TOTAL / MAX_PER_FILE + 2 }, (_, i) => ({
            path: `f${i}`,
            content: many
        }));
        const result = searchFiles(files, matcher("x"));

        expect(result.truncated).toBe(true);
        expect(result.files[0].matches).toHaveLength(MAX_PER_FILE);
        expect(result.files.reduce((sum, f) => sum + f.matches.length, 0)).toBe(MAX_TOTAL);
        expect(result.total).toBe(files.length * (MAX_PER_FILE + 10));
    });
});

describe("searchText with empty matches", () => {
    it("gets past emoji, which take two characters", () => {
        const matcher = buildMatcher(options("a*", { regex: true })) as RegExp;
        expect(searchText("😀aa😀", matcher).matches).toMatchObject([{ column: 3, length: 2 }]);
    });
});
