import { afterEach, describe, expect, it, vi } from "vitest";
import { ImportError, isGitHubLink, parseGitHubUrl, readGitHubRepo } from "./read-github";

describe("parseGitHubUrl", () => {
    it("accepts the common ways of writing a repository", () => {
        const expected = { owner: "vercel", repo: "next.js", ref: null, file: false };

        expect(parseGitHubUrl("vercel/next.js")).toEqual(expected);
        expect(parseGitHubUrl("github.com/vercel/next.js")).toEqual(expected);
        expect(parseGitHubUrl("https://github.com/vercel/next.js/")).toEqual(expected);
        expect(parseGitHubUrl("https://github.com/vercel/next.js.git")).toEqual(expected);
        expect(parseGitHubUrl(" https://www.github.com/vercel/next.js?tab=readme ")).toEqual(
            expected
        );
    });

    it("keeps everything after /tree/, which may be a branch with slashes or a folder", () => {
        expect(parseGitHubUrl("https://github.com/a/b/tree/release/v2")).toEqual({
            owner: "a",
            repo: "b",
            ref: "release/v2",
            file: false
        });
    });

    it("accepts links to a single file", () => {
        expect(parseGitHubUrl("https://github.com/a/b/blob/main/src/x.ts")).toEqual({
            owner: "a",
            repo: "b",
            ref: "main/src/x.ts",
            file: true
        });
    });

    it("rejects anything else", () => {
        expect(parseGitHubUrl("")).toBeNull();
        expect(parseGitHubUrl("just-a-name")).toBeNull();
        expect(parseGitHubUrl("https://gitlab.com/a/b")).toBeNull();
        expect(parseGitHubUrl("https://github.com/a/b/pulls")).toBeNull();
    });

    it("rejects '.' and '..', which would lead the request away from the repository", () => {
        expect(parseGitHubUrl("../..")).toBeNull();
        expect(parseGitHubUrl("a/..")).toBeNull();
        expect(parseGitHubUrl("./b")).toBeNull();
        expect(parseGitHubUrl("https://github.com/a/b/tree/../../../../user")).toBeNull();
        expect(parseGitHubUrl("https://github.com/a/b/tree/main/%2e%2e/x")).toBeNull();
        expect(parseGitHubUrl("https://github.com/a/.github/tree/v1..x")?.ref).toBe("v1..x");
    });

    it("rejects text of more than one line, even when a line holds a link", () => {
        expect(parseGitHubUrl("github.com/a/b#x\nmore text")).toBeNull();
        expect(parseGitHubUrl("notes\ngithub.com/a/b")).toBeNull();
    });

    it("handles long runs of '#' and '/' quickly", () => {
        expect(parseGitHubUrl(`a/b${"#".repeat(200_000)}`)).toEqual({
            owner: "a",
            repo: "b",
            ref: null,
            file: false
        });
        expect(parseGitHubUrl(`a/b/tree/main${"/".repeat(200_000)}x`)?.ref).toMatch(/^main\//);
    });
});

describe("isGitHubLink", () => {
    it("needs github.com, so arbitrary pasted text doesn't start an import", () => {
        expect(isGitHubLink("https://github.com/vercel/next.js")).toBe(true);
        expect(isGitHubLink("vercel/next.js")).toBe(false);
        expect(isGitHubLink("see https://github.com/a/b for details")).toBe(false);
    });
});

/** A fake GitHub: `trees` maps a ref to its listing; raw files are served from `files`. */
function fakeGitHub(
    trees: Record<
        string,
        { tree: { path: string; type: string; size?: number }[]; truncated?: boolean }
    >,
    files: Record<string, string | null>
) {
    const calls: string[] = [];
    vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string) => {
            calls.push(url);
            const tree = /\/git\/trees\/(.+)\?recursive=1$/.exec(url);
            if (tree) {
                const listing = trees[decodeURIComponent(tree[1])];
                return listing ? Response.json(listing) : new Response(null, { status: 404 });
            }
            const raw = /raw\.githubusercontent\.com\/[^/]+\/[^/]+\/(.+)$/.exec(url)!;
            const body = files[decodeURIComponent(raw[1])];
            if (body === undefined) return new Response(null, { status: 404 });
            if (body === null) throw new TypeError("network down");
            return new Response(body);
        })
    );
    return calls;
}

describe("readGitHubRepo", () => {
    afterEach(() => vi.unstubAllGlobals());

    const blob = (path: string) => ({ path, type: "blob", size: 10 });

    it("finds the branch in a /tree/ link and imports only that folder", async () => {
        const calls = fakeGitHub(
            { main: { tree: [blob("src/a.ts"), blob("docs/b.md")] } },
            { "main/src/a.ts": "export {}" }
        );

        const result = await readGitHubRepo("https://github.com/o/r/tree/main/src");

        expect(result.files.map((f) => f.path)).toEqual(["r/src/a.ts"]);
        expect(calls.filter((url) => url.includes("/git/trees/"))).toHaveLength(1);
    });

    it("tries longer branch names when the shorter one doesn't exist", async () => {
        fakeGitHub({ "release/v2": { tree: [blob("a.ts")] } }, { "release/v2/a.ts": "x" });

        const result = await readGitHubRepo("https://github.com/o/r/tree/release/v2");

        expect(result.files.map((f) => f.path)).toEqual(["r/a.ts"]);
    });

    it("imports the whole repository from a link to one file", async () => {
        fakeGitHub(
            { main: { tree: [blob("src/a.ts"), blob("b.ts")] } },
            { "main/src/a.ts": "a", "main/b.ts": "b" }
        );

        const result = await readGitHubRepo("https://github.com/o/r/blob/main/src/a.ts");

        expect(result.files.map((f) => f.path).sort()).toEqual(["r/b.ts", "r/src/a.ts"]);
    });

    it("warns about a cut-off listing and files that couldn't be downloaded", async () => {
        fakeGitHub(
            { HEAD: { tree: [blob("a.ts"), blob("b.ts")], truncated: true } },
            { "HEAD/a.ts": "a", "HEAD/b.ts": null }
        );

        const result = await readGitHubRepo("o/r");

        expect(result.files.map((f) => f.path)).toEqual(["r/a.ts"]);
        expect(result.warning).toMatch(/only part of this repository/);
        expect(result.warning).toMatch(/1 file couldn't be downloaded/);
    });

    it("explains a missing folder", async () => {
        fakeGitHub({ main: { tree: [blob("a.ts")] } }, {});

        await expect(readGitHubRepo("https://github.com/o/r/tree/main/nope")).rejects.toThrow(
            ImportError
        );
    });

    it("sends a token to the API only, and no auth header without one", async () => {
        fakeGitHub({ HEAD: { tree: [blob("a.ts")] } }, { "HEAD/a.ts": "a" });
        const fetchMock = vi.mocked(fetch);
        const authOf = (index: number) =>
            new Headers(fetchMock.mock.calls[index][1]?.headers).get("Authorization");

        await readGitHubRepo("o/r", undefined, undefined, undefined, "secret");
        expect(authOf(0)).toBe("Bearer secret");
        expect(authOf(1)).toBeNull();

        fetchMock.mockClear();
        await readGitHubRepo("o/r");
        expect(authOf(0)).toBeNull();
    });
});

describe("links and downloads that need care", () => {
    afterEach(() => vi.unstubAllGlobals());

    it("decodes a path copied from the address bar", () => {
        expect(parseGitHubUrl("https://github.com/a/b/tree/main/my%20docs")?.ref).toBe(
            "main/my docs"
        );
        expect(parseGitHubUrl("https://github.com/a/b/tree/main/100%")?.ref).toBe("main/100%");
    });

    it("tries a file again when its download is cut off halfway", async () => {
        let downloads = 0;
        vi.stubGlobal("fetch", async (url: string) => {
            if (url.startsWith("https://api.github.com/")) {
                return Response.json({ tree: [{ path: "a.ts", type: "blob", size: 1 }] });
            }
            downloads += 1;
            const cutOff = { ok: true, arrayBuffer: () => Promise.reject(new TypeError("lost")) };
            return downloads === 1 ? cutOff : new Response("a");
        });
        const { files, warning } = await readGitHubRepo("a/b");
        expect(files.map((f) => f.content)).toEqual(["a"]);
        expect(warning).toBeUndefined();
    });
});
