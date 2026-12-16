import JSZip from "jszip";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readGitHub, readZip } from "./index";

async function zipOf(files: Record<string, string>) {
    const zip = new JSZip();
    for (const [path, content] of Object.entries(files)) zip.file(path, content);
    return zip.generateAsync({ type: "uint8array" });
}

describe("readZip", () => {
    it("reads a zip's text files, with paths inside the zip", async () => {
        const bytes = await zipOf({
            "repo/src/a.ts": "a",
            "repo/.env": "SECRET=1",
            "repo/.gitignore": "*.log",
            "repo/x.log": "log"
        });
        const { files } = await readZip(bytes);
        expect(files.map((f) => f.path).sort()).toEqual([".gitignore", "src/a.ts"]);
    });

    it("applies stricter filters on top", async () => {
        const bytes = await zipOf({ "repo/a.ts": "a".repeat(100), "repo/b.ts": "b" });
        const { files, skipped } = await readZip(bytes, { maxFileSize: 10 });
        expect(files.map((f) => f.path)).toEqual(["b.ts"]);
        expect(skipped).toEqual([{ path: "a.ts", reason: "too-large" }]);
    });

    it("explains a file that isn't a zip", async () => {
        await expect(readZip(new TextEncoder().encode("not a zip"))).rejects.toMatchObject({
            code: "BAD_SOURCE"
        });
        await expect(readZip("missing.zip")).rejects.toMatchObject({ code: "BAD_SOURCE" });
    });
});

describe("readGitHub", () => {
    afterEach(() => vi.unstubAllGlobals());

    function fakeGitHub(status = 200) {
        const fetchMock = vi.fn(async (url: string) => {
            if (url.includes("/git/trees/")) {
                return status === 200
                    ? Response.json({ tree: [{ path: "src/a.ts", type: "blob", size: 1 }] })
                    : new Response(null, { status });
            }
            return new Response("a");
        });
        vi.stubGlobal("fetch", fetchMock);
        return fetchMock;
    }

    it("reads a repo, sending the token to the API", async () => {
        const fetchMock = fakeGitHub();
        const { files } = await readGitHub("https://github.com/o/r", { token: "t0k" });
        expect(files).toEqual([{ path: "src/a.ts", content: "a", size: 1 }]);
        const init = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
        expect(new Headers(init[1].headers).get("Authorization")).toBe("Bearer t0k");
    });

    it("explains a missing repo and the rate limit for a terminal", async () => {
        fakeGitHub(404);
        await expect(readGitHub("https://github.com/o/r")).rejects.toMatchObject({
            code: "GITHUB",
            message: expect.stringMatching(/clone it/)
        });
        fakeGitHub(403);
        await expect(readGitHub("https://github.com/o/r")).rejects.toThrow(/GITHUB_TOKEN/);
        await expect(readGitHub("not a link")).rejects.toMatchObject({ code: "GITHUB" });
    });
});
