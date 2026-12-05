import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const file = (path: string) => ({ path, content: `// ${path}`, size: 10 });

const session = {
    name: "Auth work",
    repoName: "repo",
    timestamp: 1,
    selected: ["repo/a.ts"],
    totalTokens: 42,
    files: [file("repo/a.ts"), file("repo/b.ts")]
};

const storage = new Map<string, string>();
vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key)
});

/** The store as a newly opened page sees it: a fresh module over the same database. */
async function openPage() {
    vi.resetModules();
    return (await import("./sessions-store")).useSessionsStore;
}

describe("sessions store", () => {
    beforeEach(() => {
        storage.clear();
        indexedDB = new IDBFactory();
    });

    it("lists sessions without their files, and loads the files on request", async () => {
        expect(await (await openPage()).getState().saveSession(session)).toBe(true);

        const store = await openPage();
        await store.getState().loadFromStorage();

        const [summary] = store.getState().sessions;
        expect(summary).toMatchObject({ name: "Auth work", fileCount: 2 });
        expect(summary).not.toHaveProperty("files");
        expect(await store.getState().loadSessionFiles(summary.id)).toEqual(session.files);
    });

    it("deletes a session and its files", async () => {
        const store = await openPage();
        await store.getState().saveSession(session);
        const { id } = store.getState().sessions[0];

        await store.getState().deleteSession(id);

        expect(store.getState().sessions).toEqual([]);
        expect(await store.getState().loadSessionFiles(id)).toBeNull();
    });

    it("moves the files out of sessions saved by the previous database version", async () => {
        await new Promise<void>((resolve) => {
            const request = indexedDB.open("codepiler", 1);
            request.onupgradeneeded = () =>
                request.result
                    .createObjectStore("sessions", { keyPath: "id" })
                    .put({ ...session, id: "v1" });
            request.onsuccess = () => {
                request.result.close();
                resolve();
            };
        });

        const store = await openPage();
        await store.getState().loadFromStorage();

        expect(store.getState().sessions[0]).toMatchObject({ id: "v1", fileCount: 2 });
        expect(store.getState().sessions[0]).not.toHaveProperty("files");
        expect(await store.getState().loadSessionFiles("v1")).toEqual(session.files);
    });

    it("moves sessions from localStorage and only then removes them there", async () => {
        storage.set("codepiler_sessions", JSON.stringify([{ ...session, id: "old" }]));
        const store = await openPage();

        await store.getState().loadFromStorage();

        expect(store.getState().sessions.map((s) => s.id)).toEqual(["old"]);
        expect(storage.has("codepiler_sessions")).toBe(false);
    });

    it("keeps the localStorage copy when IndexedDB can't be opened", async () => {
        storage.set("codepiler_sessions", JSON.stringify([{ ...session, id: "old" }]));
        const store = await openPage();
        vi.spyOn(indexedDB, "open").mockImplementation(() => {
            throw new Error("blocked");
        });

        await store.getState().loadFromStorage();

        expect(storage.has("codepiler_sessions")).toBe(true);
    });
});
