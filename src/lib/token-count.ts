// Tokenizing a whole project blocks for seconds, so counting runs in a Web Worker.
// Where workers aren't available the tokenizer is loaded and run on the main thread instead.

type Job = { texts: string[]; resolve: (counts: number[]) => void };

let worker: Worker | null | undefined;
let nextId = 0;
const pending = new Map<number, Job>();

async function countHere(texts: string[]) {
    const { countTokens } = await import("gpt-tokenizer");
    const options = { disallowedSpecial: new Set<string>() };
    return texts.map((text) => countTokens(text, options));
}

function getWorker() {
    if (worker !== undefined) return worker;

    try {
        worker = new Worker(new URL("./token-worker.ts", import.meta.url), { type: "module" });
    } catch {
        worker = null;
        return worker;
    }

    worker.onmessage = (event: MessageEvent<{ id: number; counts: number[] }>) => {
        const job = pending.get(event.data.id);
        pending.delete(event.data.id);
        job?.resolve(event.data.counts);
    };

    worker.onerror = () => {
        worker?.terminate();
        worker = null;
        for (const [id, job] of pending) {
            pending.delete(id);
            void countHere(job.texts).then(job.resolve);
        }
    };

    return worker;
}

const BATCH_SIZE = 200;

/**
 * Token count of each text, in order. Large lists are sent to the worker in batches so
 * progress can be reported between them.
 */
export async function countTokensBatch(
    texts: string[],
    onProgress?: (done: number, total: number) => void
): Promise<number[]> {
    if (texts.length <= BATCH_SIZE) return countOneBatch(texts);

    const counts: number[] = [];
    for (let start = 0; start < texts.length; start += BATCH_SIZE) {
        counts.push(...(await countOneBatch(texts.slice(start, start + BATCH_SIZE))));
        onProgress?.(counts.length, texts.length);
    }
    return counts;
}

function countOneBatch(texts: string[]): Promise<number[]> {
    const target = typeof Worker === "undefined" ? null : getWorker();
    if (!target) return countHere(texts);

    return new Promise((resolve) => {
        const id = nextId++;
        pending.set(id, { texts, resolve });
        target.postMessage({ id, texts });
    });
}
