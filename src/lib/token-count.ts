// Tokenizing a whole project blocks for seconds, so counting runs in a small pool of Web
// Workers, one batch per worker at a time. Where workers aren't available the tokenizer is
// loaded and run on the main thread instead.

import type { OnProgress } from "@/store/repo-store";

type Job = {
    id: number;
    texts: string[];
    signal?: AbortSignal;
    resolve: (counts: number[]) => void;
    reject: (reason: unknown) => void;
};

type Slot = { worker: Worker; job: Job | null };

/** A batch is sent once it holds this many files or this many characters, whichever is first. */
const BATCH_FILES = 200;
const BATCH_CHARS = 1_000_000;

let createWorker = () =>
    new Worker(new URL("./token-worker.ts", import.meta.url), { type: "module" });

const slots: Slot[] = [];
const queue: Job[] = [];
let workersFailed = false;
let nextId = 0;

/** Tests only: replaces how workers are created and resets the pool. */
export function setWorkerFactory(factory: () => Worker) {
    createWorker = factory;
    for (const slot of slots) slot.worker.terminate();
    slots.length = 0;
    queue.length = 0;
    workersFailed = false;
}

function poolSize() {
    // each worker loads its own copy of the tokenizer, so a few go a long way
    const cores = typeof navigator === "undefined" ? 2 : (navigator.hardwareConcurrency ?? 2);
    return Math.min(4, Math.max(1, cores - 1));
}

async function countHere(texts: string[]) {
    const { countTokens } = await import("gpt-tokenizer");
    const options = { disallowedSpecial: new Set<string>() };
    return texts.map((text) => countTokens(text, options));
}

function runHere(job: Job) {
    countHere(job.texts).then(job.resolve, job.reject);
}

/** After any worker error, every count runs on the main thread, as before the pool existed. */
function failWorkers() {
    workersFailed = true;
    for (const slot of slots.splice(0)) {
        slot.worker.terminate();
        if (slot.job) runHere(slot.job);
    }
    for (const job of queue.splice(0)) runHere(job);
}

function addSlot(): Slot | null {
    let worker: Worker;
    try {
        worker = createWorker();
    } catch {
        failWorkers();
        return null;
    }

    const slot: Slot = { worker, job: null };
    worker.onmessage = (event: MessageEvent<{ id: number; counts: number[] }>) => {
        const job = slot.job;
        slot.job = null;
        if (job?.id === event.data.id) job.resolve(event.data.counts);
        pump();
    };
    worker.onerror = failWorkers;
    slots.push(slot);
    return slot;
}

/** Hands queued jobs to idle workers, adding workers up to the pool size while jobs wait. */
function pump() {
    while (queue.length > 0 && !workersFailed) {
        const job = queue[0];
        if (job.signal?.aborted) {
            queue.shift();
            job.reject(job.signal.reason);
            continue;
        }

        const slot =
            slots.find((s) => s.job === null) ?? (slots.length < poolSize() ? addSlot() : null);
        if (!slot) return;

        queue.shift();
        slot.job = job;
        slot.worker.postMessage({ id: job.id, texts: job.texts });
    }
}

/** Token count of each text in one batch. Jobs waiting when `signal` aborts are dropped. */
function submit(texts: string[], signal?: AbortSignal): Promise<number[]> {
    return new Promise((resolve, reject) => {
        const job = { id: nextId++, texts, signal, resolve, reject };
        if (typeof Worker === "undefined" || workersFailed) {
            runHere(job);
            return;
        }
        queue.push(job);
        pump();
    });
}

/** Splits texts into batches of at most BATCH_FILES files and about BATCH_CHARS characters. */
export function splitBatches(texts: string[]): [start: number, end: number][] {
    const batches: [number, number][] = [];
    let start = 0;
    let chars = 0;

    texts.forEach((text, index) => {
        if (index > start && (index - start >= BATCH_FILES || chars + text.length > BATCH_CHARS)) {
            batches.push([start, index]);
            start = index;
            chars = 0;
        }
        chars += text.length;
    });
    if (start < texts.length) batches.push([start, texts.length]);

    return batches;
}

/** Token count of each text, in order. Batches run in parallel across the worker pool. */
export async function countTokensBatch(
    texts: string[],
    onProgress?: OnProgress
): Promise<number[]> {
    const counts = new Array<number>(texts.length);
    let done = 0;

    await Promise.all(
        splitBatches(texts).map(async ([start, end]) => {
            const batch = await submit(texts.slice(start, end));
            batch.forEach((count, offset) => (counts[start + offset] = count));
            done += end - start;
            if (texts.length > BATCH_FILES) onProgress?.(done, texts.length);
        })
    );

    return counts;
}

/**
 * Counts files while they are still being read: `add` queues each file and sends a batch to
 * the pool as soon as one is full, and `finish` waits for the rest. Aborting `signal` drops
 * the batches still waiting, so a cancelled import doesn't keep the workers busy.
 */
export function createTokenCounter(signal?: AbortSignal) {
    const counts: Record<string, number> = {};
    const jobs: Promise<void>[] = [];
    let paths: string[] = [];
    let texts: string[] = [];
    let chars = 0;
    let total = 0;
    let done = 0;
    let report: OnProgress | undefined;

    const flush = () => {
        if (texts.length === 0) return;
        const batchPaths = paths;
        const job = submit(texts, signal).then((batch) => {
            batchPaths.forEach((path, index) => (counts[path] = batch[index]));
            done += batchPaths.length;
            report?.(done, total);
        });
        // a dropped batch rejects; that's only an error for whoever awaits finish()
        job.catch(() => {});
        jobs.push(job);
        paths = [];
        texts = [];
        chars = 0;
    };

    return {
        add(path: string, content: string) {
            paths.push(path);
            texts.push(content);
            chars += content.length;
            total += 1;
            if (texts.length >= BATCH_FILES || chars >= BATCH_CHARS) flush();
        },

        /** Sends what's left and resolves to every added file's count, by path. */
        async finish(onProgress?: OnProgress): Promise<Record<string, number>> {
            flush();
            report = onProgress;
            onProgress?.(done, total);
            await Promise.all(jobs);
            return counts;
        }
    };
}
