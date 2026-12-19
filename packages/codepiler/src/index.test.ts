import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { pile, readProject, version } from "./index";
import { sampleProject } from "./testing/sample";

const SAMPLE = sampleProject();
const paths = (result: { files: { path: string }[] }) => result.files.map((f) => f.path);

describe("pile", () => {
    it("has a version", () => {
        expect(typeof version).toBe("string");
    });

    it("piles a folder with the default filters", async () => {
        const result = await pile({ root: SAMPLE });
        expect(paths(result)).not.toContain(".env");
        expect(paths(result)).toContain("src/index.ts");
        expect(result.secrets).toEqual([{ path: "src/config.ts", kind: "AWS access key" }]);
        expect(result.skipped).toEqual(
            expect.arrayContaining([{ path: "node_modules/", reason: "ignored-folder" }])
        );
        expect(result.prompt.startsWith("===== FILE: .env.example =====")).toBe(true);
    });

    it("follows imports, through the tsconfig alias, to the depth asked", async () => {
        const result = await pile({ root: SAMPLE, paths: ["src/index.ts"], deps: 2 });
        expect(result.files.map((f) => [f.path, f.reason])).toEqual([
            ["src/auth.ts", "dependency"],
            ["src/index.ts", "selected"],
            ["src/session.ts", "dependency"],
            ["src/util.ts", "dependency"]
        ]);
        const deeper = await pile({ root: SAMPLE, paths: ["src/index.ts"], deps: 3 });
        // session.ts imports "~/config"
        expect(paths(deeper)).toContain("src/config.ts");
    });

    it("takes folders, globs and line ranges as paths, with --include on top", async () => {
        expect(paths(await pile({ root: SAMPLE, paths: ["src"], include: ["**/u*"] }))).toEqual([
            "src/util.test.ts",
            "src/util.ts"
        ]);
        expect(paths(await pile({ root: SAMPLE, paths: ["src/*.test.ts"] }))).toEqual([
            "src/util.test.ts"
        ]);
        const ranged = await pile({ root: SAMPLE, paths: ["src/index.ts:4-6"], rootName: true });
        expect(ranged.files[0]).toMatchObject({
            path: "sample/src/index.ts",
            lines: { start: 4, end: 6 }
        });
    });

    it("reports files outside the chosen paths as filtered, also when deps read them all", async () => {
        const narrow = await pile({ root: SAMPLE, paths: ["src/util.ts"] });
        expect(narrow.skipped).toContainEqual({ path: "src/auth.ts", reason: "filtered" });
        const withDeps = await pile({ root: SAMPLE, paths: ["src/util.ts"], dependents: 1 });
        expect(paths(withDeps)).toEqual(["src/index.ts", "src/util.test.ts", "src/util.ts"]);
    });

    it("rejects a missing path, a missing folder and two sources", async () => {
        await expect(pile({ root: SAMPLE, paths: ["srcc"] })).rejects.toMatchObject({
            code: "BAD_SOURCE"
        });
        await expect(pile({ root: join(SAMPLE, "nope") })).rejects.toMatchObject({
            code: "BAD_SOURCE"
        });
        await expect(
            pile({ paths: ["https://github.com/o/r", "https://github.com/o/s"] })
        ).rejects.toMatchObject({ code: "MIXED_SOURCES" });
    });

    it("piles a zip, with paths inside it", async () => {
        const zip = new JSZip();
        zip.file("app/src/a.ts", "a");
        zip.file("app/b.md", "b");
        const dir = mkdtempSync(join(tmpdir(), "codepiler-"));
        try {
            writeFileSync(join(dir, "app.zip"), await zip.generateAsync({ type: "uint8array" }));
            const result = await pile({ root: dir, paths: ["app.zip", "src"] });
            expect(paths(result)).toEqual(["src/a.ts"]);
            expect(paths(await pile({ root: join(dir, "app.zip") }))).toEqual(["b.md", "src/a.ts"]);
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    });
});

describe("readProject", () => {
    it("returns the files without the root, or with it", async () => {
        const { files, skipped } = await readProject(SAMPLE, { paths: ["src"] });
        expect(files.map((f) => f.path)).toContain("src/auth.ts");
        expect(files.every((f) => f.path.startsWith("src/"))).toBe(true);
        expect(skipped).toEqual(expect.arrayContaining([{ path: ".env", reason: "secret-file" }]));
        const named = await readProject(SAMPLE, { rootName: true });
        expect(named.files[0].path).toBe("sample/.env.example");
    });
});
