import { RepoFile } from "@/types/repo";
import type { OnProgress } from "@/store/repo-store";
import { mapLimit } from "./concurrency";
import { createGitignoreFilter, isGitignorePath } from "./gitignore-filter";
import { decodeText, FileEntry } from "./pre-filter";

/** Readers hand control back to the browser after this many files, so the page stays responsive. */
export const YIELD_EVERY = 20;

/** Files read at once: enough to hide disk latency, few enough to keep memory low (≤ 200 KB each). */
const READ_CONCURRENCY = 16;

export async function yieldToBrowser() {
    await new Promise<void>((resolve) => {
        setTimeout(resolve, 0);
    });
}

export async function readFiles(
    entries: FileEntry[],
    onProgress?: OnProgress,
    signal?: AbortSignal,
    /** Called with each file kept, as soon as it is read. */
    onFile?: (file: RepoFile) => void
): Promise<RepoFile[]> {
    // The .gitignore files are read first, so the files they exclude are never read at all.
    const gitignores = await Promise.all(
        entries
            .filter((entry) => isGitignorePath(entry.path))
            .map(async (entry) => ({ path: entry.path, content: await entry.file.text() }))
    );
    const keep = createGitignoreFilter(
        entries.map((entry) => entry.path),
        gitignores
    );
    const wanted = entries.filter((entry) => keep(entry.path));

    let done = 0;

    // read in parallel; results keep the order of `wanted`
    const result = await mapLimit(
        wanted,
        READ_CONCURRENCY,
        async ({ file, path }): Promise<RepoFile | null> => {
            const content = decodeText(new Uint8Array(await file.arrayBuffer()));
            const repoFile = content === null ? null : { path, content, size: file.size };
            if (repoFile) onFile?.(repoFile);

            done += 1;
            onProgress?.(done, wanted.length);
            if (done % YIELD_EVERY === 0) await yieldToBrowser();

            return repoFile;
        },
        signal
    );

    return result.filter((file): file is RepoFile => file !== null);
}

export function entriesFromFileList(files: FileList | File[]): FileEntry[] {
    return Array.from(files).map((file) => ({
        file,
        path: (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name
    }));
}
