import { useRepoStore } from "@/store/repo-store";
import { RepoFile } from "@/types/repo";
import { buildMatcher, searchFiles, SearchOptions, SearchResult } from "./search-core";
import type { SearchRequest } from "./search-worker";

export type SearchOutcome =
    | { status: "done"; result: SearchResult }
    | { status: "error"; error: string }
    /** A newer search took its place. */
    | { status: "cancelled" };

export type SearchProgress = { searched: number; total: number };

type WorkerMessage =
    | { type: "results"; id: number; result: SearchResult }
    | { type: "progress"; id: number; searched: number; total: number }
    | { type: "error"; id: number; error: string };

/**
 * A search that makes no progress for this long is stopped: a regex such as (a+)+$ can take
 * practically forever on one line, and the worker can only be stopped from outside.
 */
const STALL_MS = 3000;

let worker: Worker | null = null;
let workersFailed = false;
/** The files the worker has, so only changes need sending. */
let synced: { importId: number; files: RepoFile[]; byPath: Map<string, RepoFile> } | null = null;
let nextId = 1;
let pending: {
    id: number;
    resolve: (outcome: SearchOutcome) => void;
    onProgress?: (progress: SearchProgress) => void;
    timer: ReturnType<typeof setTimeout>;
} | null = null;

const post = (message: SearchRequest) => worker?.postMessage(message);

function settle(outcome: SearchOutcome) {
    if (!pending) return;
    clearTimeout(pending.timer);
    pending.resolve(outcome);
    pending = null;
}

function stopWorker() {
    worker?.terminate();
    worker = null;
    synced = null;
}

function startWorker() {
    if (worker || workersFailed || typeof Worker === "undefined") return worker;
    try {
        worker = new Worker(new URL("./search-worker.ts", import.meta.url), { type: "module" });
    } catch {
        workersFailed = true;
        return null;
    }
    worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
        const message = event.data;
        if (message.id !== pending?.id) return;
        if (message.type === "progress") {
            restartStallTimer();
            pending.onProgress?.({ searched: message.searched, total: message.total });
        } else if (message.type === "error") {
            settle({ status: "error", error: message.error });
        } else {
            settle({ status: "done", result: message.result });
        }
    };
    worker.onerror = () => {
        workersFailed = true;
        stopWorker();
        settle({ status: "error", error: "Search stopped working in this browser." });
    };
    return worker;
}

/** Sends the worker what changed in the project since it last saw it. */
function sync() {
    const { files, importId } = useRepoStore.getState();
    if (synced?.files === files) return;

    if (!synced || synced.importId !== importId) {
        post({ type: "files", files: files.map(({ path, content }) => ({ path, content })) });
    } else {
        // an edit replaces only the edited file's object
        for (const file of files) {
            if (synced.byPath.get(file.path) !== file) {
                post({ type: "update", path: file.path, content: file.content });
            }
        }
        const current = new Set(files.map((f) => f.path));
        for (const path of synced.byPath.keys()) {
            if (!current.has(path)) post({ type: "remove", path });
        }
    }
    synced = { importId, files, byPath: new Map(files.map((f) => [f.path, f])) };
}

function restartStallTimer() {
    if (!pending) return;
    clearTimeout(pending.timer);
    pending.timer = setTimeout(() => {
        stopWorker();
        settle({
            status: "error",
            error: "That search took too long and was stopped. Try a simpler expression."
        });
    }, STALL_MS);
}

/** Searches the open project's files. A newer call cancels an older one that is still running. */
export function searchProject(
    options: SearchOptions,
    onProgress?: (progress: SearchProgress) => void
): Promise<SearchOutcome> {
    settle({ status: "cancelled" });

    if (!startWorker()) {
        // no workers: small projects are still quick to search here
        const matcher = buildMatcher(options);
        if (!(matcher instanceof RegExp))
            return Promise.resolve({ status: "error", error: matcher.error });
        return Promise.resolve({
            status: "done",
            result: searchFiles(useRepoStore.getState().files, matcher)
        });
    }

    sync();
    const id = nextId++;
    return new Promise((resolve) => {
        pending = { id, resolve, onProgress, timer: setTimeout(() => {}, 0) };
        restartStallTimer();
        post({ type: "search", id, options });
    });
}
