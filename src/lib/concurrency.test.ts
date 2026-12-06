import { describe, expect, it } from "vitest";
import { createLimiter, mapLimit } from "./concurrency";

const tick = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

describe("mapLimit", () => {
    it("keeps the input order and never runs more than the limit at once", async () => {
        let running = 0;
        let peak = 0;
        const result = await mapLimit([5, 1, 4, 2, 3, 0], 2, async (ms) => {
            running += 1;
            peak = Math.max(peak, running);
            await tick(ms);
            running -= 1;
            return ms * 10;
        });
        expect(result).toEqual([50, 10, 40, 20, 30, 0]);
        expect(peak).toBe(2);
    });

    it("stops starting items once the signal aborts", async () => {
        const controller = new AbortController();
        const started: number[] = [];
        const run = mapLimit(
            [0, 1, 2, 3, 4, 5],
            1,
            async (n) => {
                started.push(n);
                if (n === 1) controller.abort();
                await tick();
            },
            controller.signal
        );
        await expect(run).rejects.toThrow();
        expect(started).toEqual([0, 1]);
    });

    it("rejects with the first error", async () => {
        const run = mapLimit([1, 2, 3], 3, async (n) => {
            if (n === 2) throw new Error("boom");
            return n;
        });
        await expect(run).rejects.toThrow("boom");
    });

    it("handles an empty list", async () => {
        expect(await mapLimit([], 4, async () => 1)).toEqual([]);
    });
});

describe("createLimiter", () => {
    it("queues tasks beyond the limit and runs them all", async () => {
        const run = createLimiter(3);
        let running = 0;
        let peak = 0;
        const results = await Promise.all(
            Array.from({ length: 10 }, (_, i) =>
                run(async () => {
                    running += 1;
                    peak = Math.max(peak, running);
                    await tick(1);
                    running -= 1;
                    return i;
                })
            )
        );
        expect(results).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
        expect(peak).toBe(3);
    });

    it("frees the slot when a task fails", async () => {
        const run = createLimiter(1);
        await expect(run(async () => Promise.reject(new Error("x")))).rejects.toThrow("x");
        expect(await run(async () => "next")).toBe("next");
    });
});
