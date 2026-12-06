/**
 * Runs `fn` over `items` with at most `limit` calls in flight. Results keep the input order.
 * An aborted signal stops new items from starting; the first error rejects the whole run.
 */
export async function mapLimit<T, R>(
    items: readonly T[],
    limit: number,
    fn: (item: T, index: number) => Promise<R>,
    signal?: AbortSignal
): Promise<R[]> {
    const results = new Array<R>(items.length);
    let next = 0;

    const worker = async () => {
        while (next < items.length) {
            signal?.throwIfAborted();
            const index = next++;
            results[index] = await fn(items[index], index);
        }
    };

    await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
    return results;
}

/** Returns `run(task)`, which starts at most `limit` tasks at once and queues the rest. */
export function createLimiter(limit: number) {
    let active = 0;
    const queue: (() => void)[] = [];

    return async function run<R>(task: () => Promise<R>): Promise<R> {
        if (active >= limit) await new Promise<void>((resolve) => queue.push(resolve));
        active += 1;
        try {
            return await task();
        } finally {
            active -= 1;
            queue.shift()?.();
        }
    };
}
