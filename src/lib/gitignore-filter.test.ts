import { describe, expect, it } from "vitest";
import { createGitignoreMatcher, filterGitignore } from "./gitignore-filter";

const file = (path: string, content = "") => ({ path, content, size: content.length });
const paths = (files: { path: string }[]) => files.map((f) => f.path);

describe("filterGitignore", () => {
    it("applies the root .gitignore relative to the project folder", () => {
        const result = filterGitignore([
            file("repo/.gitignore", "*.log\n/generated"),
            file("repo/app.log"),
            file("repo/generated/a.ts"),
            file("repo/src/generated/b.ts")
        ]);

        expect(paths(result)).toEqual(["repo/.gitignore", "repo/src/generated/b.ts"]);
    });

    it("applies nested .gitignore files to their own folder only", () => {
        const result = filterGitignore([
            file("repo/packages/web/.gitignore", "cache/"),
            file("repo/packages/web/cache/x.json"),
            file("repo/cache/y.json")
        ]);

        expect(paths(result)).toEqual(["repo/packages/web/.gitignore", "repo/cache/y.json"]);
    });

    it("lets a deeper .gitignore re-include a file", () => {
        const result = filterGitignore([
            file("repo/.gitignore", "*.json"),
            file("repo/config/.gitignore", "!keep.json"),
            file("repo/config/keep.json"),
            file("repo/config/drop.json")
        ]);

        expect(paths(result)).toContain("repo/config/keep.json");
        expect(paths(result)).not.toContain("repo/config/drop.json");
    });
});

describe("createGitignoreMatcher", () => {
    it("tests folders as folders, so trailing-slash rules match them", () => {
        const matcher = createGitignoreMatcher("repo");
        matcher.add("repo/.gitignore", "generated/\n*.log\n/out-*");
        expect(matcher.keeps("repo/generated", true)).toBe(false);
        expect(matcher.keeps("repo/src/generated", true)).toBe(false);
        expect(matcher.keeps("repo/out-web", true)).toBe(false);
        expect(matcher.keeps("repo/src/out-web", true)).toBe(true);
        expect(matcher.keeps("repo/src", true)).toBe(true);
        // a file named like a folder rule is not a folder
        expect(matcher.keeps("repo/generated")).toBe(true);
        expect(matcher.keeps("repo/app.log")).toBe(false);
    });

    it("applies rules added later only below their own folder", () => {
        const matcher = createGitignoreMatcher("repo");
        matcher.add("repo/packages/web/.gitignore", "cache/");
        expect(matcher.keeps("repo/packages/web/cache", true)).toBe(false);
        expect(matcher.keeps("repo/packages/webapp/cache", true)).toBe(true);
        expect(matcher.keeps("repo/cache", true)).toBe(true);
    });

    it("keeps the project folder itself and works without one", () => {
        expect(createGitignoreMatcher("repo").keeps("repo", true)).toBe(true);
        const loose = createGitignoreMatcher(null);
        expect(loose.keeps("one/node_modules", true)).toBe(false);
        expect(loose.keeps("a.ts")).toBe(true);
    });
});

describe("a .gitignore inside an ignored folder", () => {
    it("can't bring that folder's files back, as in git", () => {
        const result = filterGitignore([
            file("repo/.gitignore", "cache/"),
            file("repo/cache/.gitignore", "!*"),
            file("repo/cache/a.ts"),
            file("repo/a.ts")
        ]);
        expect(paths(result)).toEqual(["repo/.gitignore", "repo/a.ts"]);
    });
});
