import JSZip from "jszip";
import { describe, expect, it, vi } from "vitest";
import { readFiles } from "./read-files";
import { readZipFile } from "./read-zip";

const paths = (files: { path: string }[]) => files.map((f) => f.path);

async function zipOf(entries: Record<string, string | Uint8Array>, name = "project.zip") {
    const zip = new JSZip();
    for (const [path, content] of Object.entries(entries)) zip.file(path, content);
    return new File([await zip.generateAsync({ type: "arraybuffer" })], name);
}

describe("readZipFile", () => {
    it("keeps the archive's own top folder", async () => {
        const result = await readZipFile(await zipOf({ "app/src/a.ts": "a", "app/b.md": "b" }));
        expect(paths(result.files).sort()).toEqual(["app/b.md", "app/src/a.ts"]);
        expect(result.total).toBe(2);
    });

    it("adds a folder named after the archive when there is none", async () => {
        const result = await readZipFile(await zipOf({ "a.ts": "a", "src/b.ts": "b" }, "demo.zip"));
        expect(paths(result.files).sort()).toEqual(["demo/a.ts", "demo/src/b.ts"]);
    });

    it("skips binaries, filtered paths and gitignored files", async () => {
        const result = await readZipFile(
            await zipOf({
                "app/.gitignore": "generated/",
                "app/src/a.ts": "a",
                "app/generated/big.ts": "x",
                "app/node_modules/x/index.js": "y",
                "app/blob.bin": new Uint8Array([1, 0, 2])
            })
        );
        expect(paths(result.files).sort()).toEqual(["app/.gitignore", "app/src/a.ts"]);
    });

    it("stops when cancelled", async () => {
        const controller = new AbortController();
        controller.abort();
        await expect(
            readZipFile(await zipOf({ "app/a.ts": "a" }), undefined, controller.signal)
        ).rejects.toMatchObject({ name: "AbortError" });
    });
});

describe("readFiles", () => {
    it("never reads the files a .gitignore excludes", async () => {
        const ignored = new File(["secret build output"], "out.js");
        const spy = vi.spyOn(ignored, "arrayBuffer");

        const result = await readFiles([
            { path: "repo/.gitignore", file: new File(["generated/"], ".gitignore") },
            { path: "repo/src/a.ts", file: new File(["a"], "a.ts") },
            { path: "repo/generated/out.js", file: ignored }
        ]);

        expect(paths(result)).toEqual(["repo/.gitignore", "repo/src/a.ts"]);
        expect(spy).not.toHaveBeenCalled();
    });

    it("keeps the listing order when files finish reading out of order", async () => {
        const slow = new File(["slow"], "a.ts");
        const read = slow.arrayBuffer.bind(slow);
        vi.spyOn(slow, "arrayBuffer").mockImplementation(
            () => new Promise((resolve) => setTimeout(() => resolve(read()), 20))
        );
        const onFile = vi.fn();

        const result = await readFiles(
            [
                { path: "repo/a.ts", file: slow },
                { path: "repo/b.ts", file: new File(["b"], "b.ts") },
                { path: "repo/c.bin", file: new File([new Uint8Array([0, 1])], "c.bin") }
            ],
            undefined,
            undefined,
            onFile
        );

        expect(paths(result)).toEqual(["repo/a.ts", "repo/b.ts"]);
        expect(onFile.mock.calls.map(([file]) => file.path)).toEqual(["repo/b.ts", "repo/a.ts"]);
    });

    it("stops when cancelled", async () => {
        const controller = new AbortController();
        controller.abort();
        await expect(
            readFiles(
                [{ path: "repo/a.ts", file: new File(["a"], "a.ts") }],
                undefined,
                controller.signal
            )
        ).rejects.toMatchObject({ name: "AbortError" });
    });
});

describe("zips made on macOS", () => {
    it("keep the project's own folder, ignoring __MACOSX beside it", async () => {
        const result = await readZipFile(
            await zipOf({ "app/src/a.ts": "a", "__MACOSX/app/src/._a.ts": "x" }, "Archive.zip")
        );
        expect(paths(result.files)).toEqual(["app/src/a.ts"]);
        expect(result.total).toBe(1);
    });
});
