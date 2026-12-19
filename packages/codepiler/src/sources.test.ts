import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { buildScope, isGlob, parsePathArg, toRootRelative } from "./sources";

describe("parsePathArg", () => {
    it.each([
        ["src/a.ts", { path: "src/a.ts" }],
        ["src", { path: "src" }],
        ["src/**/*.ts", { path: "src/**/*.ts" }],
        ["src/a.ts:42", { path: "src/a.ts", range: { start: 42, end: 42 } }],
        ["src/a.ts:10-50", { path: "src/a.ts", range: { start: 10, end: 50 } }],
        ["C:\\a.ts", { path: "C:\\a.ts" }],
        ["C:\\a.ts:3-4", { path: "C:\\a.ts", range: { start: 3, end: 4 } }]
    ])("%s", (arg, expected) => {
        expect(parsePathArg(arg)).toEqual(expected);
    });
});

describe("toRootRelative", () => {
    const root = resolve("project");
    it("makes paths relative to the root, with forward slashes", () => {
        expect(toRootRelative(root, "src/a.ts")).toBe("src/a.ts");
        expect(toRootRelative(root, resolve(root, "src", "b.ts"))).toBe("src/b.ts");
        expect(toRootRelative(root, ".")).toBe("");
        expect(toRootRelative(root, "a.ts", resolve(root, "src"))).toBe("src/a.ts");
    });

    it("rejects a path outside the root", () => {
        expect(() => toRootRelative(root, "../x")).toThrow(/outside the project folder/);
    });
});

describe("buildScope", () => {
    const kinds: Record<string, "file" | "folder"> = { "src/a.ts": "file", src: "folder" };
    const kindOf = (path: string) => kinds[path] ?? null;

    it("tells files, folders and globs apart, and collects line ranges", () => {
        expect(
            buildScope(
                [
                    { path: "src/a.ts", range: { start: 1, end: 2 } },
                    { path: "src" },
                    { path: "**/*.md" }
                ],
                kindOf
            )
        ).toEqual({
            scope: [
                { kind: "file", path: "src/a.ts" },
                { kind: "folder", path: "src" },
                { kind: "glob", path: "**/*.md" }
            ],
            ranges: { "src/a.ts": { start: 1, end: 2 } }
        });
        expect(isGlob("app/[id]/page.tsx")).toBe(true);
    });

    it("means the whole project for the root", () => {
        expect(buildScope([{ path: "" }, { path: "src" }], kindOf).scope).toEqual([]);
    });

    it("rejects a missing path and lines of a folder", () => {
        expect(() => buildScope([{ path: "srcc" }], kindOf)).toThrow(/"srcc" wasn't found/);
        expect(() => buildScope([{ path: "src", range: { start: 1, end: 1 } }], kindOf)).toThrow(
            /isn't one/
        );
    });
});
