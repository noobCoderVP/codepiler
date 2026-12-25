import { describe, expect, it } from "vitest";
import { buildRepoTree } from "./build-tree";
import { filterTreeByFile, filterTreeByQuery } from "./filter-tree";
import { getInitialSelection } from "./initial-selection";

const tree = buildRepoTree(["repo/src/a.ts", "repo/src/lib/b.ts", "repo/README.md"]);

describe("buildRepoTree", () => {
    it("nests folders and lists every file below each folder", () => {
        const [root] = tree;
        expect(root).toMatchObject({ name: "repo", type: "folder" });
        expect(root.filePaths.sort()).toEqual([
            "repo/README.md",
            "repo/src/a.ts",
            "repo/src/lib/b.ts"
        ]);

        const src = root.children!.find((n) => n.name === "src")!;
        expect(src.filePaths.sort()).toEqual(["repo/src/a.ts", "repo/src/lib/b.ts"]);
    });

    it("handles a folder holding hundreds of thousands of files", () => {
        const paths = Array.from({ length: 300_000 }, (_, i) => `repo/src/f${i}.ts`);
        const [root] = buildRepoTree(paths);
        expect(root.filePaths).toHaveLength(300_000);
    });
});

describe("filterTreeByQuery", () => {
    it("keeps matches and the folders leading to them", () => {
        const [root] = filterTreeByQuery(tree, "b.ts");
        const src = root.children!.find((n) => n.name === "src")!;
        expect(src.children!.map((n) => n.name)).toEqual(["lib"]);
    });

    it("returns the tree unchanged for an empty query", () => {
        expect(filterTreeByQuery(tree, "  ")).toBe(tree);
    });
});

describe("filterTreeByFile", () => {
    it("drops folders left empty and recomputes their file lists", () => {
        const [root] = filterTreeByFile(tree, (path) => path.endsWith(".md"));
        expect(root.children!.map((n) => n.name)).toEqual(["README.md"]);
        expect(root.filePaths).toEqual(["repo/README.md"]);
    });
});

describe("getInitialSelection", () => {
    const file = (path: string, length = 10) => ({
        path,
        content: "x".repeat(length),
        size: length
    });

    it("prefers the README and source files", () => {
        const selected = getInitialSelection([
            file("repo/data/fixture.csv"),
            file("repo/src/index.ts"),
            file("repo/README.md")
        ]);
        expect(selected.slice(0, 2)).toEqual(["repo/README.md", "repo/src/index.ts"]);
    });

    it("stays within the character budget but always picks at least one file", () => {
        expect(getInitialSelection([file("repo/src/huge.ts", 500_000)])).toEqual([
            "repo/src/huge.ts"
        ]);
        const selected = getInitialSelection([
            file("repo/src/a.ts", 200_000),
            file("repo/src/b.ts", 200_000),
            file("repo/src/c.ts", 10)
        ]);
        expect(selected).toEqual(["repo/src/a.ts", "repo/src/c.ts"]);
    });
});

describe("buildRepoTree with unusual names", () => {
    it("accepts folders named like an object's own properties", () => {
        const [root] = buildRepoTree(["repo/constructor/a.ts", "repo/__proto__/b.ts"]);
        expect(root.filePaths.sort()).toEqual(["repo/__proto__/b.ts", "repo/constructor/a.ts"]);
    });
});
