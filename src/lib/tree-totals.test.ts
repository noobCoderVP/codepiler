import { describe, expect, it } from "vitest";
import { buildRepoTree } from "./build-tree";
import { filterTreeByFile } from "./filter-tree";
import { countFileTypes, folderTokenTotals } from "./tree-totals";

const paths = [
    "repo/src/a.ts",
    "repo/src/lib/b.ts",
    "repo/src/c.css",
    "repo/README.md",
    "repo/x.md"
];

describe("countFileTypes", () => {
    it("counts files per extension, the most used first and ties by name", () => {
        expect(countFileTypes(paths.map((path) => ({ path })))).toEqual([
            ["md", 2],
            ["ts", 2],
            ["css", 1]
        ]);
    });

    it("gives nothing for no files", () => {
        expect(countFileTypes([])).toEqual([]);
    });
});

describe("folderTokenTotals", () => {
    const tokens = {
        "repo/src/a.ts": 10,
        "repo/src/lib/b.ts": 5,
        "repo/src/c.css": 2,
        "repo/README.md": 100
    };

    it("adds up the files below every folder, nested folders included", () => {
        const totals = folderTokenTotals(buildRepoTree(paths), tokens);
        expect(Object.fromEntries(totals)).toEqual({
            repo: 117,
            "repo/src": 17,
            "repo/src/lib": 5
        });
    });

    it("covers only the files left in a filtered tree", () => {
        const shown = filterTreeByFile(buildRepoTree(paths), (path) => path.endsWith(".ts"));
        expect(Object.fromEntries(folderTokenTotals(shown, tokens))).toEqual({
            repo: 15,
            "repo/src": 15,
            "repo/src/lib": 5
        });
    });
});
