import { describe, expect, it } from "vitest";
import { countText } from "@/lib/count-text";
import { SelectOptions } from "./options";
import { selectFiles } from "./select";

const file = (path: string, content: string) => ({
    path: `p/${path}`,
    content,
    size: content.length
});

const project = [
    file("src/a.ts", 'import { b } from "./b";\nexport const useAuth = b;'),
    file("src/b.ts", 'import { c } from "./c";\nexport const b = c;'),
    file("src/c.ts", "export const c = 1;"),
    file("src/a.test.ts", 'import { useAuth } from "./a";'),
    file(".github/ci.yml", "on: push"),
    file("README.MD", "# Title\nfetch(url) is UseAuth's job")
];

const pick = (options: SelectOptions, scope = []) => {
    const { selected, filtered } = selectFiles(project, "p", options, scope);
    return {
        paths: selected.map((s) => s.file.path.slice(2)),
        reasons: Object.fromEntries(selected.map((s) => [s.file.path.slice(2), s.reason])),
        filtered: filtered.map((p) => p.slice(2))
    };
};

describe("selectFiles", () => {
    it("keeps everything, in path order, with no options", () => {
        expect(pick({}).paths).toEqual([
            ".github/ci.yml",
            "README.MD",
            "src/a.test.ts",
            "src/a.ts",
            "src/b.ts",
            "src/c.ts"
        ]);
    });

    it("includes and excludes by glob, dotfiles too", () => {
        expect(pick({ include: ["**/*.yml"] }).paths).toEqual([".github/ci.yml"]);
        const { paths, filtered } = pick({ include: ["src/**"], exclude: ["**/*.test.ts"] });
        expect(paths).toEqual(["src/a.ts", "src/b.ts", "src/c.ts"]);
        expect(filtered).toContain("src/a.test.ts");
    });

    it("matches extensions ignoring case and a leading dot", () => {
        expect(pick({ extensions: [".MD"] }).paths).toEqual(["README.MD"]);
        expect(pick({ excludeExtensions: ["ts"] }).paths).toEqual([".github/ci.yml", "README.MD"]);
    });

    it("keeps files whose tokens equal the range's ends", () => {
        const c = countText(project[2].content);
        expect(pick({ minTokens: c, maxTokens: c }).paths).toContain("src/c.ts");
        expect(pick({ minTokens: c + 1, maxTokens: c + 1 }).paths).not.toContain("src/c.ts");
    });

    it("searches like the app: text, regex, case and whole word", () => {
        expect(pick({ grep: "useauth" }).paths).toEqual(["README.MD", "src/a.test.ts", "src/a.ts"]);
        expect(pick({ grep: { query: "useAuth", caseSensitive: true } }).paths).toEqual([
            "src/a.test.ts",
            "src/a.ts"
        ]);
        expect(pick({ grep: { query: "fetch\\(", regex: true } }).paths).toEqual(["README.MD"]);
        expect(pick({ grep: { query: "use", wholeWord: true } }).paths).toEqual([]);
    });

    it("rejects a line range for a file that isn't chosen", () => {
        expect(() =>
            pick({ include: ["src/c.ts"], ranges: { "src/a.ts": { start: 1, end: 1 } } })
        ).toThrow(/src\/a\.ts, but it isn't among the chosen files/);
    });

    it("adds dependencies and dependents with their reasons", () => {
        const deps = pick({ include: ["src/a.ts"], deps: 2 });
        expect(deps.reasons).toEqual({
            "src/a.ts": "selected",
            "src/b.ts": "dependency",
            "src/c.ts": "dependency"
        });
        const dependents = pick({ include: ["src/a.ts"], dependents: 1 });
        expect(dependents.reasons).toEqual({
            "src/a.test.ts": "dependent",
            "src/a.ts": "selected"
        });
        // dependencies come in even past the exclude glob, and aren't reported as left out
        const excluded = pick({
            include: ["src/a.ts", "src/b.ts"],
            exclude: ["src/c.ts"],
            deps: 1
        });
        expect(excluded.reasons).toEqual({
            "src/a.ts": "selected",
            "src/b.ts": "selected",
            "src/c.ts": "dependency"
        });
        expect(excluded.filtered).not.toContain("src/c.ts");
    });

    it("limits to the scope of paths given", () => {
        const scoped = pick({}, [
            { kind: "file", path: "README.MD" },
            { kind: "folder", path: ".github" }
        ] as never);
        expect(scoped.paths).toEqual([".github/ci.yml", "README.MD"]);
        expect(pick({}, [{ kind: "glob", path: "src/[ab].ts" }] as never).paths).toEqual([
            "src/a.ts",
            "src/b.ts"
        ]);
    });
});
