import { useDepsStore } from "@/store/deps-store";
import { useRepoStore } from "@/store/repo-store";
import { RepoFile } from "@/types/repo";
import type { DepsAnswer, DepsFile, DepsRequest } from "./deps-index";
import { invertDeps, patchImportedBy } from "./graph";
import { depLanguage, isDepConfig } from "./languages";

// Keeps useDepsStore in step with the open project: reads its imports in a worker once per
// project, then again for each file that changes. Where workers aren't available, or one
// stops working, the same reading runs on the page's thread.

/** Edits arrive while typing; the imports are read again once they pause. */
const SYNC_DELAY_MS = 300;

let createWorker = () =>
    new Worker(new URL("./deps-worker.ts", import.meta.url), { type: "module" });

let worker: Worker | null = null;
let workersFailed = false;
/** The files last sent, so only changes need sending. */
let synced: { importId: number; files: RepoFile[]; byPath: Map<string, RepoFile> } | null = null;
let version = 0;
/** Answers from before this message are about a project that has since been replaced. */
let projectVersion = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
/** Reading on the page's thread, loaded only when needed. */
let local: Promise<(message: DepsRequest) => DepsAnswer> | null = null;
let localQueue: Promise<void> = Promise.resolve();

/** Tests only: replaces how the worker is created and forgets what was sent. */
export function setDepsWorkerFactory(factory: () => Worker) {
    createWorker = factory;
    worker?.terminate();
    worker = null;
    workersFailed = false;
    synced = null;
    local = null;
}

const isRead = (path: string) => depLanguage(path) !== null || isDepConfig(path);
const toSend = (files: RepoFile[]): DepsFile[] =>
    files.filter((f) => isRead(f.path)).map(({ path, content }) => ({ path, content }));

// Answers arrive in the order sent, and every one is applied: a patch builds on the one before.
function receive(message: DepsAnswer) {
    if (message.version < projectVersion) return;
    if (message.type === "error") {
        useDepsStore.setState({ status: "failed" });
    } else if (message.type === "result") {
        const { deps, configErrors } = message.result;
        useDepsStore.setState({
            status: "ready",
            deps,
            importedBy: invertDeps(deps),
            configErrors
        });
    } else {
        const { deps, importedBy } = useDepsStore.getState();
        useDepsStore.setState({
            deps: { ...deps, ...message.changed },
            importedBy: patchImportedBy(importedBy, deps, message.changed)
        });
    }
}

function startWorker(): Worker | null {
    if (worker || workersFailed || typeof Worker === "undefined") return worker;
    try {
        worker = createWorker();
    } catch {
        workersFailed = true;
        return null;
    }
    worker.onmessage = (event: MessageEvent<DepsAnswer>) => receive(event.data);
    worker.onerror = () => {
        // read everything again here, on the page's thread
        workersFailed = true;
        worker?.terminate();
        worker = null;
        synced = null;
        sync();
    };
    return worker;
}

function runHere(message: DepsRequest) {
    local ??= import("./deps-index").then(({ answer, createDepsIndex }) => {
        const index = createDepsIndex();
        return (request) => answer(index, request);
    });
    const reply = local;
    localQueue = localQueue.then(async () => {
        try {
            receive((await reply)(message));
        } catch (error) {
            receive({ type: "error", version: message.version, error: String(error) });
        }
    });
}

function send(message: DepsRequest) {
    const target = startWorker();
    if (target) target.postMessage(message);
    else runHere(message);
}

/** Sends what changed in the project since the last time. */
export function sync() {
    const { files, importId } = useRepoStore.getState();
    if (synced?.files === files) return;

    if (files.length === 0) {
        projectVersion = ++version;
        synced = null;
        useDepsStore.setState({ status: "idle", deps: {}, importedBy: {}, configErrors: [] });
        return;
    }

    const paths = files.map((f) => f.path);
    if (!synced || synced.importId !== importId) {
        projectVersion = ++version;
        useDepsStore.setState({ status: "scanning", deps: {}, importedBy: {}, configErrors: [] });
        send({ type: "files", version, files: toSend(files), paths });
    } else {
        const { byPath } = synced;
        // an edit replaces only the edited file's object; a new or renamed file has a new path
        const changed = files.filter((f) => byPath.get(f.path) !== f);
        const pathsChanged = files.length !== byPath.size || files.some((f) => !byPath.has(f.path));
        const changedRead = toSend(changed);
        if (changedRead.length > 0 || pathsChanged) {
            send({
                type: "update",
                version: ++version,
                files: changedRead,
                paths: pathsChanged ? paths : null
            });
        }
    }
    synced = { importId, files, byPath: new Map(files.map((f) => [f.path, f])) };
}

/** Keeps the imports up to date while the workspace is open. Returns a function that stops it. */
export function startDepsSync() {
    const schedule = () => {
        clearTimeout(timer);
        timer = setTimeout(sync, SYNC_DELAY_MS);
    };
    const unsubscribe = useRepoStore.subscribe((state, previous) => {
        if (state.files !== previous.files) schedule();
    });
    schedule();
    return () => {
        unsubscribe();
        clearTimeout(timer);
    };
}
