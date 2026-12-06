import { countTokens } from "gpt-tokenizer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    countTokensBatch,
    createTokenCounter,
    setWorkerFactory,
    splitBatches
} from "./token-count";

/** A fake worker that "counts" characters and answers after a random delay. */
class FakeWorker {
    static created = 0;
    static peakBusy = 0;
    static busy = 0;
    onmessage: ((event: MessageEvent) => void) | null = null;
    onerror: (() => void) | null = null;

    constructor() {
        FakeWorker.created += 1;
    }

    postMessage({ id, texts }: { id: number; texts: string[] }) {
        FakeWorker.busy += 1;
        FakeWorker.peakBusy = Math.max(FakeWorker.peakBusy, FakeWorker.busy);
        setTimeout(() => {
            FakeWorker.busy -= 1;
            if (texts.includes("CRASH")) this.onerror?.();
            else
                this.onmessage?.({
                    data: { id, counts: texts.map((t) => t.length) }
                } as MessageEvent);
        }, Math.random() * 5);
    }

    terminate() {}
}

describe("splitBatches", () => {
    it("cuts batches at 200 files", () => {
        const batches = splitBatches(Array.from({ length: 450 }, () => "x"));
        expect(batches).toEqual([
            [0, 200],
            [200, 400],
            [400, 450]
        ]);
    });

    it("cuts batches at about a million characters, keeping huge files alone", () => {
        const big = "x".repeat(600_000);
        expect(splitBatches([big, big, "a", "b"])).toEqual([
            [0, 1],
            [1, 4]
        ]);
        expect(splitBatches(["x".repeat(2_000_000), "a"])).toEqual([
            [0, 1],
            [1, 2]
        ]);
    });

    it("returns nothing for no texts", () => {
        expect(splitBatches([])).toEqual([]);
    });
});

describe("without workers", () => {
    it("counts on the main thread with the real tokenizer", async () => {
        const texts = ["hello world", "const x = 1;", ""];
        expect(await countTokensBatch(texts)).toEqual(texts.map((t) => countTokens(t)));
    });
});

describe("worker pool", () => {
    beforeEach(() => {
        vi.stubGlobal("Worker", FakeWorker);
        vi.stubGlobal("navigator", { hardwareConcurrency: 8 });
        FakeWorker.created = 0;
        FakeWorker.peakBusy = 0;
        FakeWorker.busy = 0;
        setWorkerFactory(() => new FakeWorker() as unknown as Worker);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("keeps counts in input order across parallel batches, using at most 4 workers", async () => {
        const texts = Array.from({ length: 1_000 }, (_, i) => "x".repeat(i % 50));
        const progress: number[] = [];

        const counts = await countTokensBatch(texts, (done) => progress.push(done));

        expect(counts).toEqual(texts.map((t) => t.length));
        expect(FakeWorker.created).toBe(4);
        expect(FakeWorker.peakBusy).toBeLessThanOrEqual(4);
        expect(progress.at(-1)).toBe(1_000);
    });

    it("starts a single worker for a single small job", async () => {
        expect(await countTokensBatch(["abc"])).toEqual([3]);
        expect(FakeWorker.created).toBe(1);
    });

    it("counts on the main thread once a worker fails", async () => {
        const counts = await countTokensBatch(["CRASH", "hello"]);
        expect(counts).toEqual([countTokens("CRASH"), countTokens("hello")]);
    });

    it("counts files added while reading, by path", async () => {
        const counter = createTokenCounter();
        for (let i = 0; i < 450; i += 1) counter.add(`repo/f${i}.ts`, "x".repeat(i));

        const seen: [number, number][] = [];
        const counts = await counter.finish((done, total) => seen.push([done, total]));

        expect(Object.keys(counts)).toHaveLength(450);
        expect(counts["repo/f123.ts"]).toBe(123);
        expect(seen.at(-1)).toEqual([450, 450]);
    });

    it("drops waiting batches when cancelled", async () => {
        const controller = new AbortController();
        const counter = createTokenCounter(controller.signal);
        for (let i = 0; i < 5_000; i += 1) counter.add(`repo/f${i}.ts`, "x");
        controller.abort();

        await expect(counter.finish()).rejects.toMatchObject({ name: "AbortError" });
        // only the batches already handed to the 4 workers were posted
        expect(FakeWorker.created).toBe(4);
    });
});
