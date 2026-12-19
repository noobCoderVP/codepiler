// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RepoFile } from "@/types/repo";

// Token counting runs in a Web Worker, which tests don't have: count characters instead.
vi.mock("./token-count", () => ({
    countTokensBatch: vi.fn(async (texts: string[]) => texts.map((text) => text.length)),
    createTokenCounter: () => {
        const counts: Record<string, number> = {};
        return {
            add: (path: string, content: string) => (counts[path] = content.length),
            finish: async () => counts
        };
    }
}));

vi.mock("./read-github", async (importOriginal) => ({
    ...(await importOriginal<typeof import("./read-github")>()),
    readGitHubRepo: vi.fn()
}));

import { openFile, useEditorStore } from "@/store/editor-store";
import { useRepoStore } from "@/store/repo-store";
import { useSelectionStore } from "@/store/selection-store";
import { useViewerStore } from "@/store/viewer-store";
import { ImportError, readGitHubRepo } from "./read-github";
import {
    applyRepo,
    cancelImport,
    loadEntries,
    loadGitHub,
    loadSample,
    loadSaved
} from "./repo-loader";
import { countTokensBatch } from "./token-count";

const file = (path: string, content: string): RepoFile => ({
    path,
    content,
    size: content.length
});

const entry = (path: string, content: string) => ({
    path,
    file: new File([content], path.split("/").pop()!)
});

/** A GitHub download that waits until the test settles it, and fails once cancelled. */
function pendingDownload() {
    let finish!: (files: RepoFile[]) => void;
    vi.mocked(readGitHubRepo).mockImplementationOnce(
        (_url, _onProgress, signal) =>
            new Promise((resolve, reject) => {
                finish = (files) => resolve({ files, total: files.length });
                signal?.addEventListener("abort", () => reject(new DOMException("", "AbortError")));
            })
    );
    return { finish: (files: RepoFile[]) => finish(files) };
}

beforeEach(() => {
    vi.clearAllMocks();
    useRepoStore.setState({
        files: [],
        tokenMap: {},
        loading: false,
        error: null,
        summary: null,
        progress: null
    });
    useSelectionStore.getState().setInitialSelection([]);
    useViewerStore.setState({ activePath: null });
});

describe("loading a project", () => {
    it("replaces the workspace and reports what was loaded", async () => {
        expect(await loadSample()).toBe(true);

        const { files, tokenMap, loading, error, summary } = useRepoStore.getState();
        expect(files.length).toBeGreaterThan(0);
        expect(Object.keys(tokenMap)).toEqual(files.map((f) => f.path));
        expect(loading).toBe(false);
        expect(error).toBeNull();
        expect(summary).toMatchObject({ loaded: files.length, skipped: 0 });

        const selected = useSelectionStore.getState().selected;
        expect(summary!.preselected).toBe(selected.size);
        expect(useViewerStore.getState().activePath).toBe([...selected][0] ?? null);
    });

    it("skips files that aren't source code, and counts them as skipped", async () => {
        const ok = await loadEntries([
            entry("app/src/main.ts", "export const a = 1;"),
            entry("app/node_modules/lib/index.js", "module.exports = 1;"),
            entry("app/.env", "SECRET=1")
        ]);

        expect(ok).toBe(true);
        expect(useRepoStore.getState().files.map((f) => f.path)).toEqual(["app/src/main.ts"]);
        expect(useRepoStore.getState().summary).toMatchObject({ loaded: 1, skipped: 2 });
    });

    it("fails with an explanation when nothing readable is left", async () => {
        useRepoStore.setState({ files: [file("old/a.ts", "a")] });

        expect(await loadEntries([entry("app/node_modules/x.js", "x")])).toBe(false);
        const { error, files, loading } = useRepoStore.getState();
        expect(error).toMatch(/No readable source files found/);
        expect(loading).toBe(false);
        expect(files.map((f) => f.path)).toEqual(["old/a.ts"]);
    });

    it("shows a reader's own message, and a general one for unexpected errors", async () => {
        vi.mocked(readGitHubRepo).mockRejectedValueOnce(new ImportError("Repository not found."));
        expect(await loadGitHub("owner/missing")).toBe(false);
        expect(useRepoStore.getState().error).toBe("Repository not found.");

        vi.mocked(readGitHubRepo).mockRejectedValueOnce(new TypeError("x is undefined"));
        expect(await loadGitHub("owner/broken")).toBe(false);
        expect(useRepoStore.getState().error).toMatch(/^Couldn't read those files/);
    });
});

describe("one import at a time", () => {
    it("ignores a second import while one is running", async () => {
        const download = pendingDownload();
        const first = loadGitHub("owner/repo");

        expect(await loadSample()).toBe(false);

        download.finish([file("repo/a.ts", "const a = 1;")]);
        expect(await first).toBe(true);
        expect(useRepoStore.getState().files.map((f) => f.path)).toEqual(["repo/a.ts"]);
    });

    it("keeps the previous project when an import is cancelled, without an error", async () => {
        useRepoStore.setState({ files: [file("old/a.ts", "a")] });
        pendingDownload();
        const running = loadGitHub("owner/repo");

        cancelImport();

        expect(await running).toBe(false);
        const { error, files, loading } = useRepoStore.getState();
        expect(error).toBeNull();
        expect(loading).toBe(false);
        expect(files.map((f) => f.path)).toEqual(["old/a.ts"]);
    });
});

describe("applyRepo", () => {
    it("counts only the files that weren't counted while reading", async () => {
        await applyRepo(
            [file("p/a.ts", "aaaa"), file("p/b.ts", "bb")],
            ["p/b.ts"],
            undefined,
            undefined,
            {
                "p/a.ts": 40
            }
        );

        expect(countTokensBatch).toHaveBeenCalledWith(["bb"], undefined);
        expect(useRepoStore.getState().tokenMap).toEqual({ "p/a.ts": 40, "p/b.ts": 2 });
        expect(useViewerStore.getState().activePath).toBe("p/b.ts");
    });

    it("closes the tabs of the project it replaces", async () => {
        await loadSample();
        const first = useRepoStore.getState().files[0].path;
        openFile(first, { pin: true });
        expect(useEditorStore.getState().activeFile).toBe(first);

        expect(await loadSaved([file("saved/x.ts", "x")], ["saved/x.ts"])).toBe(true);
        expect(useEditorStore.getState().activeFile).toBeNull();
        expect(JSON.stringify(useEditorStore.getState())).not.toContain(first);
        expect(useRepoStore.getState().summary).toBeNull();
    });
});
