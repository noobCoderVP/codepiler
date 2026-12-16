import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import * as fsPromises from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFolder } from "./read-disk";
import { sampleProject } from "./testing/sample";

vi.mock("node:fs/promises", { spy: true });

const SAMPLE = sampleProject();

describe("readFolder", () => {
    afterEach(() => vi.clearAllMocks());

    it("reads the text files with / paths, and says why the rest were skipped", async () => {
        const { root, files, skipped } = await readFolder(SAMPLE);
        expect(root).toBe("sample");
        expect(files.map((f) => f.path)).toEqual([
            "sample/.env.example",
            "sample/.gitignore",
            "sample/README.md",
            "sample/src/auth.ts",
            "sample/src/config.ts",
            "sample/src/index.ts",
            "sample/src/session.ts",
            "sample/src/util.test.ts",
            "sample/src/util.ts",
            "sample/tsconfig.json"
        ]);
        expect(skipped).toEqual(
            expect.arrayContaining([
                { path: "sample/.env", reason: "secret-file" },
                { path: "sample/logo.png", reason: "binary" },
                { path: "sample/generated/", reason: "gitignore" },
                { path: "sample/node_modules/", reason: "ignored-folder" }
            ])
        );
    });

    it("never opens an ignored folder", async () => {
        await readFolder(SAMPLE);
        const opened = vi.mocked(fsPromises.opendir).mock.calls.map(([dir]) => String(dir));
        expect(opened.some((dir) => dir.includes("node_modules"))).toBe(false);
        expect(opened.some((dir) => dir.endsWith("src"))).toBe(true);
    });

    it("reads everything without the default ignores and .gitignore", async () => {
        const { files } = await readFolder(SAMPLE, { defaultIgnores: false, gitignore: false });
        const paths = files.map((f) => f.path);
        expect(paths).toContain("sample/node_modules/x/index.js");
        expect(paths).toContain("sample/generated/out.ts");
        expect(paths).not.toContain("sample/.env");
    });

    it("reports progress, and stops when aborted", async () => {
        const progress: number[] = [];
        await readFolder(SAMPLE, { onProgress: (done) => progress.push(done) });
        expect(progress.at(-1)).toBe(10);

        const controller = new AbortController();
        controller.abort();
        await expect(readFolder(SAMPLE, { signal: controller.signal })).rejects.toMatchObject({
            code: "ABORTED"
        });
    });

    it("lists files it isn't asked for as filtered, without opening them", async () => {
        const { files, skipped } = await readFolder(SAMPLE, {}, (path) =>
            path.endsWith("/util.ts")
        );
        expect(files.map((f) => f.path)).toEqual(["sample/src/util.ts"]);
        expect(skipped).toContainEqual({ path: "sample/src/auth.ts", reason: "filtered" });
        const opened = vi.mocked(fsPromises.readFile).mock.calls.map(([file]) => String(file));
        expect(opened.some((file) => file.endsWith("auth.ts"))).toBe(false);
    });

    it("skips files over the size limit without reading them", async () => {
        const { files, skipped } = await readFolder(SAMPLE, { maxFileSize: 60 });
        expect(files.every((f) => f.size <= 60)).toBe(true);
        expect(skipped).toContainEqual({ path: "sample/src/index.ts", reason: "too-large" });
    });

    it("rejects something that isn't a folder", async () => {
        await expect(readFolder(join(SAMPLE, "README.md"))).rejects.toMatchObject({
            code: "BAD_SOURCE"
        });
    });

    it("skips files whose content is binary", async () => {
        const dir = mkdtempSync(join(tmpdir(), "codepiler-"));
        try {
            writeFileSync(join(dir, "data.txt"), Buffer.from([65, 0, 66]));
            writeFileSync(join(dir, "a.txt"), "a");
            const { files, skipped } = await readFolder(dir);
            expect(files.map((f) => f.content)).toEqual(["a"]);
            expect(skipped.map((s) => s.reason)).toEqual(["binary"]);
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    });

    it("doesn't follow a link to a folder, so a loop can't hang it", async () => {
        const dir = mkdtempSync(join(tmpdir(), "codepiler-"));
        try {
            mkdirSync(join(dir, "src"));
            writeFileSync(join(dir, "src", "a.ts"), "a");
            try {
                symlinkSync(dir, join(dir, "src", "loop"), "junction");
            } catch {
                return; // creating links needs rights this machine doesn't give
            }
            const { files } = await readFolder(dir);
            expect(files.map((f) => f.path.split("/").slice(1).join("/"))).toEqual(["src/a.ts"]);
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    });
});
