import { describe, expect, it } from "vitest";
import { filterFiles } from "./filter";
import { FilterOptions } from "./options";

const file = (path: string, content = "x", size = content.length) => ({
    path: `p/${path}`,
    content,
    size
});

const project = [
    file("node_modules/a/index.js"),
    file("src/.env"),
    file(".env.example"),
    file("logo.png"),
    file("big.ts", "x", 300_000),
    file(".gitignore", "generated/\n*.log\n"),
    file("generated/a.ts"),
    file("src/.gitignore", "!keep.log\n"),
    file("src/keep.log"),
    file("other.log"),
    file("src/a.ts")
];

const reasons = (options: FilterOptions = {}) => {
    const { kept, skipped } = filterFiles(project, options);
    return {
        kept: kept.map((f) => f.path.slice(2)),
        skipped: Object.fromEntries(skipped.map((s) => [s.path.slice(2), s.reason]))
    };
};

describe("filterFiles", () => {
    it("gives each skipped file its reason, and keeps the rest", () => {
        const { kept, skipped } = reasons();
        expect(skipped).toEqual({
            "node_modules/a/index.js": "ignored-folder",
            "src/.env": "secret-file",
            "logo.png": "binary",
            "big.ts": "too-large",
            "generated/a.ts": "gitignore",
            "other.log": "gitignore"
        });
        // a nested .gitignore re-includes with !
        expect(kept).toEqual([
            ".env.example",
            ".gitignore",
            "src/.gitignore",
            "src/keep.log",
            "src/a.ts"
        ]);
    });

    it("still skips secret files without the default ignores", () => {
        const { skipped } = reasons({ defaultIgnores: false, gitignore: false });
        expect(skipped).toEqual({ "src/.env": "secret-file", "big.ts": "too-large" });
    });

    it("includes secret files and larger files when asked", () => {
        const { kept } = reasons({ includeSecretFiles: true, maxFileSize: 1_000_000 });
        expect(kept).toContain("src/.env");
        expect(kept).toContain("big.ts");
    });

    it("never treats the project folder itself as an ignored folder", () => {
        const { kept } = filterFiles([{ path: "build/src/a.ts", content: "", size: 0 }], {});
        expect(kept).toHaveLength(1);
    });
});
