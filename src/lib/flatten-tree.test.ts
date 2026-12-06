import { describe, expect, it } from "vitest";
import { buildRepoTree } from "./build-tree";
import { flattenTree, folderPaths } from "./flatten-tree";

const tree = buildRepoTree([
    "repo/src/a.ts",
    "repo/src/lib/b.ts",
    "repo/src/lib/c.ts",
    "repo/README.md"
]);

const shown = (isOpen: (path: string) => boolean) =>
    flattenTree(tree, isOpen).map(({ node, depth }) => `${depth}:${node.name}`);

describe("flattenTree", () => {
    it("lists every node in tree order when all folders are open", () => {
        expect(shown(() => true)).toEqual([
            "0:repo",
            "1:src",
            "2:a.ts",
            "2:lib",
            "3:b.ts",
            "3:c.ts",
            "1:README.md"
        ]);
    });

    it("hides the contents of closed folders", () => {
        expect(shown((path) => path !== "repo/src")).toEqual(["0:repo", "1:src", "1:README.md"]);
        expect(shown(() => false)).toEqual(["0:repo"]);
    });

    it("hides a folder's contents when a parent is closed, whatever its own state", () => {
        expect(shown((path) => path === "repo/src/lib")).toEqual(["0:repo"]);
    });
});

describe("folderPaths", () => {
    it("lists folders down to a depth", () => {
        expect(folderPaths(tree)).toEqual(["repo", "repo/src", "repo/src/lib"]);
        expect(folderPaths(tree, 1)).toEqual(["repo", "repo/src"]);
        expect(folderPaths(tree, 0)).toEqual(["repo"]);
    });
});
