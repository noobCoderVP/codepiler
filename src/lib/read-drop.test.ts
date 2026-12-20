import { describe, expect, it } from "vitest";
import { readDroppedEntries } from "./read-drop";

type Tree = { [name: string]: string | Tree };

const opened: string[] = [];

/** A fake FileSystemEntry tree; listing a folder named in `forbidden` throws. */
function entry(name: string, value: string | Tree, parent = "", forbidden: string[] = []) {
    const fullPath = `${parent}/${name}`;

    if (typeof value === "string") {
        return {
            isFile: true,
            isDirectory: false,
            name,
            fullPath,
            file: (resolve: (file: File) => void) => {
                opened.push(fullPath);
                resolve(new File([value], name));
            }
        } as unknown as FileSystemEntry;
    }

    return {
        isFile: false,
        isDirectory: true,
        name,
        fullPath,
        createReader: () => {
            let done = false;
            return {
                readEntries: (resolve: (batch: FileSystemEntry[]) => void) => {
                    if (forbidden.includes(name)) throw new Error(`listed ${name}`);
                    const batch = done
                        ? []
                        : Object.entries(value).map(([child, v]) =>
                              entry(child, v, fullPath, forbidden)
                          );
                    done = true;
                    resolve(batch);
                }
            };
        }
    } as unknown as FileSystemEntry;
}

describe("readDroppedEntries", () => {
    it("skips ignored and .gitignore'd folders without listing them", async () => {
        opened.length = 0;
        const dropped = entry(
            "repo",
            {
                ".gitignore": "generated/",
                "logo.png": "x",
                src: { "a.ts": "a" },
                generated: { "g.ts": "g" },
                node_modules: { x: { "i.js": "i" } }
            },
            "",
            ["generated", "node_modules"]
        );

        const entries = await readDroppedEntries([dropped]);

        expect(entries.map((e) => e.path).sort()).toEqual(["repo/.gitignore", "repo/src/a.ts"]);
        expect(opened).not.toContain("/repo/logo.png");
    });

    it("handles loose files dropped without a folder", async () => {
        const entries = await readDroppedEntries([entry("a.ts", "a"), entry("b.md", "b")]);
        expect(entries.map((e) => e.path)).toEqual(["a.ts", "b.md"]);
    });
});

describe("dropping folders named like ignored ones", () => {
    it("opens a single one, as it is the project, but not one among several", async () => {
        const build = entry("build", { "a.ts": "a", dist: { "b.js": "b" } });
        expect((await readDroppedEntries([build])).map((f) => f.path)).toEqual(["build/a.ts"]);

        const src = entry("src", { "c.ts": "c" });
        const both = await readDroppedEntries([src, entry("build", { "a.ts": "a" })]);
        expect(both.map((f) => f.path)).toEqual(["src/c.ts"]);
    });
});
