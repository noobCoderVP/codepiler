import { createLimiter } from "./concurrency";
import { FileEntry, isIgnoredDirPath, isSkippedFileName } from "./pre-filter";

// The Folder button's <input webkitdirectory> makes the browser list every file in the
// folder, node_modules and .git included, before we see any of them. Where the browser has
// showDirectoryPicker (Chromium), we walk the folder ourselves and never open ignored folders.

export function supportsDirectoryPicker() {
    return typeof window !== "undefined" && typeof window.showDirectoryPicker === "function";
}

/** Opens the browser's folder picker. Resolves to null when the user closes it. */
export async function pickDirectory(): Promise<FileSystemDirectoryHandle | null> {
    try {
        return await window.showDirectoryPicker!({ id: "codepiler-folder", mode: "read" });
    } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return null;
        throw error;
    }
}

/** Folder listings and file opens in flight at once. */
const WALK_CONCURRENCY = 32;

/**
 * Every file under `root` worth reading, with paths starting at the folder's name
 * ("repo/src/a.ts"), as a picked folder's paths do. Ignored folders are never listed, and
 * files skipped by name are never opened; everything else is filtered later as usual.
 */
export async function walkDirectoryHandle(
    root: FileSystemDirectoryHandle,
    signal?: AbortSignal
): Promise<FileEntry[]> {
    const run = createLimiter(WALK_CONCURRENCY);

    const walk = async (dir: FileSystemDirectoryHandle, path: string): Promise<FileEntry[]> => {
        signal?.throwIfAborted();

        const children = await run(async () => {
            const list: FileSystemHandle[] = [];
            for await (const handle of dir.values()) list.push(handle);
            return list;
        });

        const nested = await Promise.all(
            children.map(async (handle): Promise<FileEntry[]> => {
                const childPath = `${path}/${handle.name}`;

                if (handle.kind === "directory") {
                    if (isIgnoredDirPath(childPath)) return [];
                    return walk(handle as FileSystemDirectoryHandle, childPath);
                }

                if (isSkippedFileName(handle.name, dir.name)) return [];
                const file = await run(() => (handle as FileSystemFileHandle).getFile());
                return [{ file, path: childPath }];
            })
        );

        return nested.flat();
    };

    return walk(root, root.name);
}
