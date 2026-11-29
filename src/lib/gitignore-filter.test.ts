import { describe, expect, it } from "vitest";
import { filterGitignore } from "./gitignore-filter";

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
