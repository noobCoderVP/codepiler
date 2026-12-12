import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildPatch, diffLines, hunks, splitLines } from "./patch";
import { FileChange } from "./workspace-changes";

const lines = (count: number, from = 1) =>
    Array.from({ length: count }, (_, i) => `line ${i + from}\n`).join("");

describe("splitLines", () => {
    it("keeps each line's ending, and notes an unended last line", () => {
        expect(splitLines("a\r\nb\nc")).toEqual(["a\r\n", "b\n", "c"]);
        expect(splitLines("a\n")).toEqual(["a\n"]);
        expect(splitLines("")).toEqual([]);
    });
});

describe("diffLines", () => {
    it("finds the shortest edit", () => {
        expect(diffLines(["a", "b", "c"], ["a", "x", "c"])).toEqual(["=", "-", "+", "="]);
        expect(diffLines([], ["a"])).toEqual(["+"]);
        expect(diffLines(["a", "b"], ["b"])).toEqual(["-", "="]);
        expect(
            diffLines(["a", "b", "c", "a", "b", "b", "a"], ["c", "b", "a", "b", "a", "c"]).filter(
                (op) => op !== "="
            )
        ).toHaveLength(5);
    });
});

describe("hunks", () => {
    it("shows a change with three lines of context", () => {
        const before = lines(10);
        const after = before.replace("line 5\n", "line five\n");
        expect(hunks(before, after)).toBe(
            "@@ -2,7 +2,7 @@\n line 2\n line 3\n line 4\n-line 5\n+line five\n line 6\n line 7\n line 8\n"
        );
    });

    it("splits changes far apart into two hunks, and joins near ones", () => {
        const before = lines(30);
        const far = before.replace("line 3\n", "x\n").replace("line 25\n", "y\n");
        expect(hunks(before, far).match(/^@@/gm)).toHaveLength(2);
        const near = before.replace("line 3\n", "x\n").replace("line 9\n", "y\n");
        expect(hunks(before, near).match(/^@@/gm)).toHaveLength(1);
    });

    it("notes a missing line ending at the end of the file", () => {
        expect(hunks("a\n", "a\nb")).toBe(
            "@@ -1,1 +1,2 @@\n a\n+b\n\\ No newline at end of file\n"
        );
        expect(hunks("a", "a\n")).toBe("@@ -1,1 +1,1 @@\n-a\n\\ No newline at end of file\n+a\n");
    });

    it("numbers an empty side by the line before it", () => {
        expect(hunks("", "a\n")).toBe("@@ -0,0 +1,1 @@\n+a\n");
        expect(hunks("a\n", "")).toBe("@@ -1,1 +0,0 @@\n-a\n");
    });
});

describe("buildPatch", () => {
    it("writes git headers with paths inside the project's folder", () => {
        const patch = buildPatch(
            [
                { type: "add", path: "repo/new.md", after: "hi\n" },
                { type: "delete", path: "repo/old.md", before: "bye\n" }
            ],
            "repo"
        );
        expect(patch).toBe(
            "diff --git a/new.md b/new.md\nnew file mode 100644\n--- /dev/null\n+++ b/new.md\n@@ -0,0 +1,1 @@\n+hi\n" +
                "diff --git a/old.md b/old.md\ndeleted file mode 100644\n--- a/old.md\n+++ /dev/null\n@@ -1,1 +0,0 @@\n-bye\n"
        );
    });

    const git = spawnSync("git", ["--version"]);
    it.skipIf(git.status !== 0)("applies with git apply", () => {
        const dir = mkdtempSync(join(tmpdir(), "codepiler-patch-"));
        try {
            const before: Record<string, string> = {
                "src/a.ts": lines(40),
                "src/crlf.ts": "one\r\ntwo\r\nthree\r\n",
                "src/no-newline.ts": "x\ny",
                "gone.md": "bye\n"
            };
            const changes: FileChange[] = [
                {
                    type: "modify",
                    path: "repo/src/a.ts",
                    before: before["src/a.ts"],
                    after: before["src/a.ts"]
                        .replace("line 2\n", "")
                        .replace("line 30\n", "line 30\nadded\n")
                },
                {
                    type: "modify",
                    path: "repo/src/crlf.ts",
                    before: before["src/crlf.ts"],
                    after: "one\r\n2\r\nthree\r\n"
                },
                {
                    type: "modify",
                    path: "repo/src/no-newline.ts",
                    before: before["src/no-newline.ts"],
                    after: "x\nz"
                },
                { type: "delete", path: "repo/gone.md", before: before["gone.md"] },
                { type: "add", path: "repo/docs/new.md", after: "new\n" }
            ];
            for (const [path, content] of Object.entries(before)) {
                mkdirSync(dirname(join(dir, path)), { recursive: true });
                writeFileSync(join(dir, path), content);
            }
            writeFileSync(join(dir, "edits.patch"), buildPatch(changes, "repo"));

            const applied = // autocrlf would change the line endings of the files git writes
                spawnSync("git", ["-c", "core.autocrlf=false", "apply", "edits.patch"], {
                    cwd: dir,
                    encoding: "utf8"
                });
            expect(applied.stderr).toBe("");
            expect(applied.status).toBe(0);

            for (const change of changes) {
                const path = join(dir, change.path.slice("repo/".length));
                if (change.type === "delete") expect(existsSync(path)).toBe(false);
                else expect(readFileSync(path, "utf8")).toBe(change.after);
            }
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    });
});
