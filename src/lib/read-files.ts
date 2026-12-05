import { RepoFile } from "@/types/repo";
import type { OnProgress } from "@/store/repo-store";
import { createGitignoreFilter, isGitignorePath } from "./gitignore-filter";
import { decodeText, FileEntry } from "./pre-filter";

/** Readers hand control back to the browser after this many files, so the page stays responsive. */
export const YIELD_EVERY = 20;

export async function yieldToBrowser() {
    await new Promise<void>((resolve) => {
        setTimeout(resolve, 0);
    });
}

export async function readFiles(
    entries: FileEntry[],
    onProgress?: OnProgress,
    signal?: AbortSignal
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

    const result: RepoFile[] = [];

    for (let index = 0; index < wanted.length; index += 1) {
        signal?.throwIfAborted();

        const { file, path } = wanted[index];
        const content = decodeText(new Uint8Array(await file.arrayBuffer()));

        if (content !== null) {
            result.push({
                path,
                content,
                size: file.size
            });
        }

        onProgress?.(index + 1, wanted.length);

        if ((index + 1) % YIELD_EVERY === 0) {
            await yieldToBrowser();
        }
    }

    return result;
}

export function entriesFromFileList(files: FileList | File[]): FileEntry[] {
    return Array.from(files).map((file) => ({
        file,
        path: (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name
    }));
}
