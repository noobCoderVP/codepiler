import { describe, expect, it } from "vitest";
import { walkDirectoryHandle } from "./read-directory-handle";

type Tree = { [name: string]: string | Tree };

const opened: string[] = [];

/** A fake directory handle; listing a folder named "forbidden" throws, like a test tripwire. */
function dirHandle(name: string, tree: Tree, forbidden: string[] = []): FileSystemDirectoryHandle {
    return {
        kind: "directory",
        name,
        async *values() {
            if (forbidden.includes(name)) throw new Error(`listed ${name}`);
            for (const [child, value] of Object.entries(tree)) {
                yield typeof value === "string"
                    ? {
                          kind: "file",
                          name: child,
                          getFile: async () => {
                              opened.push(child);
                              return new File([value], child);
                          }
                      }
                    : dirHandle(child, value, forbidden);
            }
        }
    } as unknown as FileSystemDirectoryHandle;
}

const project = {
    "README.md": "# hi",
    "logo.png": "binary",
    "package-lock.json": "{}",
    src: { "a.ts": "a", lib: { "b.ts": "b" } },
    node_modules: { react: { "index.js": "x" } },
    ".git": { HEAD: "ref" },
    bin: { tool: "x" }
};

describe("walkDirectoryHandle", () => {
    it("lists source files under the folder's name and never opens ignored folders", async () => {
        opened.length = 0;
        const root = dirHandle("repo", project, ["node_modules", ".git", "bin"]);
        const entries = await walkDirectoryHandle(root);

        expect(entries.map((e) => e.path).sort()).toEqual([
            "repo/README.md",
            "repo/src/a.ts",
            "repo/src/lib/b.ts"
        ]);
        expect(await entries.find((e) => e.path === "repo/src/a.ts")!.file.text()).toBe("a");
    });

    it("never opens files skipped by name", async () => {
        opened.length = 0;
        await walkDirectoryHandle(dirHandle("repo", project));
        expect(opened).not.toContain("logo.png");
        expect(opened).not.toContain("package-lock.json");
    });

    it("keeps root-only rules to the top level", async () => {
        const entries = await walkDirectoryHandle(
            dirHandle("repo", { src: { bin: { "main.rs": "fn main() {}" } } })
        );
        expect(entries.map((e) => e.path)).toEqual(["repo/src/bin/main.rs"]);
    });

    it("never lists folders the project's .gitignore files exclude", async () => {
        const root = dirHandle(
            "repo",
            {
                ".gitignore": "generated/\n*.log",
                "debug.log": "x",
                generated: { "big.ts": "x" },
                packages: {
                    web: {
                        ".gitignore": "cache/",
                        cache: { "c.json": "{}" },
                        "index.ts": "w"
                    },
                    cache: { "kept.json": "{}" }
                }
            },
            // listing "generated" throws; "cache" is both ignored and kept, so it's checked by path
            ["generated"]
        );
        const entries = await walkDirectoryHandle(root);

        expect(entries.map((e) => e.path).sort()).toEqual([
            "repo/.gitignore",
            "repo/packages/cache/kept.json",
            "repo/packages/web/.gitignore",
            "repo/packages/web/index.ts"
        ]);
    });

    it("stops when cancelled", async () => {
        const controller = new AbortController();
        controller.abort();
        await expect(
            walkDirectoryHandle(dirHandle("repo", project), controller.signal)
        ).rejects.toMatchObject({ name: "AbortError" });
    });
});
