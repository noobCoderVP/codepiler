import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDepsStore } from "@/store/deps-store";
import { useRepoStore } from "@/store/repo-store";
import { answer, createDepsIndex, DepsRequest } from "./deps-index";
import { setDepsWorkerFactory, sync } from "./deps";

/** Answers like the real worker, a moment later. `crash` makes the next message fail. */
class FakeWorker {
    static sent: DepsRequest[] = [];
    static crash = false;
    onmessage: ((event: MessageEvent) => void) | null = null;
    onerror: (() => void) | null = null;
    private index = createDepsIndex();

    postMessage(message: DepsRequest) {
        FakeWorker.sent.push(message);
        setTimeout(() => {
            if (FakeWorker.crash) {
                FakeWorker.crash = false;
                this.onerror?.();
                return;
            }
            this.onmessage?.({ data: answer(this.index, message) } as MessageEvent);
        }, 1);
    }

    terminate() {}
}

const project = [
    { path: "p/a.ts", content: 'import "./b";', size: 0 },
    { path: "p/b.ts", content: "", size: 0 },
    { path: "p/README.md", content: "# hi", size: 0 }
];

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

describe("deps client", () => {
    beforeEach(() => {
        FakeWorker.sent = [];
        FakeWorker.crash = false;
        vi.stubGlobal("Worker", FakeWorker);
        setDepsWorkerFactory(() => new FakeWorker() as unknown as Worker);
        useRepoStore.getState().setRepo(project, {});
    });

    afterEach(() => vi.unstubAllGlobals());

    it("reads a new project once and shows it scanning until the answer", async () => {
        sync();
        expect(useDepsStore.getState().status).toBe("scanning");
        // only files whose imports are read are sent
        expect(FakeWorker.sent[0]).toMatchObject({ type: "files" });
        expect(FakeWorker.sent[0].files.map((f) => f.path)).toEqual(["p/a.ts", "p/b.ts"]);

        await settle();
        const state = useDepsStore.getState();
        expect(state.status).toBe("ready");
        expect(state.importedBy).toEqual({ "p/b.ts": ["p/a.ts"] });
    });

    it("sends only the edited file, and nothing for files it doesn't read", async () => {
        sync();
        await settle();

        useRepoStore.getState().updateFile("p/README.md", "changed");
        sync();
        expect(FakeWorker.sent).toHaveLength(1);

        useRepoStore.getState().updateFile("p/a.ts", "");
        sync();
        expect(FakeWorker.sent[1]).toMatchObject({
            type: "update",
            files: [{ path: "p/a.ts", content: "" }],
            paths: null
        });
        // the project stays usable while the edit is read
        expect(useDepsStore.getState().status).toBe("ready");
        await settle();
        expect(useDepsStore.getState().importedBy).toEqual({});
    });

    it("sends the new file list after a rename", async () => {
        sync();
        await settle();
        useRepoStore.getState().renameFile("p/b.ts", "p/c.ts");
        sync();
        expect(FakeWorker.sent[1]).toMatchObject({
            type: "update",
            files: [{ path: "p/c.ts" }],
            paths: ["p/a.ts", "p/c.ts", "p/README.md"]
        });
        await settle();
        expect(useDepsStore.getState().deps["p/a.ts"]).toEqual({ imports: [], outside: ["./b"] });
    });

    it("applies quick edits in turn, each sending back only its file", async () => {
        sync();
        await settle();
        useRepoStore.getState().updateFile("p/a.ts", "");
        sync();
        useRepoStore.getState().updateFile("p/b.ts", 'import "./a";');
        sync();
        await settle();
        expect(useDepsStore.getState().importedBy).toEqual({ "p/a.ts": ["p/b.ts"] });
        expect(useDepsStore.getState().deps["p/a.ts"]).toEqual({ imports: [], outside: [] });
    });

    it("ignores answers about a project that was replaced", async () => {
        sync();
        useRepoStore.getState().setRepo([{ path: "q/x.ts", content: "", size: 0 }], {});
        sync();
        await settle();
        expect(Object.keys(useDepsStore.getState().deps)).toEqual(["q/x.ts"]);
    });

    it("reads on the page's thread when the worker stops working", async () => {
        FakeWorker.crash = true;
        sync();
        await settle();
        await settle();
        expect(useDepsStore.getState().status).toBe("ready");
        expect(useDepsStore.getState().importedBy).toEqual({ "p/b.ts": ["p/a.ts"] });
    });

    it("clears everything when the project is closed", async () => {
        sync();
        await settle();
        useRepoStore.getState().setRepo([], {});
        sync();
        expect(useDepsStore.getState()).toMatchObject({ status: "idle", deps: {} });
    });
});
