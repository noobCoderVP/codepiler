import { createLimiter } from "./concurrency";
import { FileEntry, isIgnoredDirPath, isSkippedFileName } from "./pre-filter";

// Dropped folders don't appear in DataTransfer.files, so walk them through the
// (non-standard but universally supported) FileSystemEntry API instead.

function readAllEntries(reader: FileSystemDirectoryReader) {
    return new Promise<FileSystemEntry[]>((resolve, reject) => {
        const all: FileSystemEntry[] = [];

        const readBatch = () => {
            reader.readEntries((batch) => {
                if (batch.length === 0) {
                    resolve(all);
                    return;
                }

                all.push(...batch);
                readBatch();
            }, reject);
        };

        readBatch();
    });
}

function entryToFile(entry: FileSystemFileEntry) {
    return new Promise<File>((resolve, reject) => entry.file(resolve, reject));
}

/** Folder listings and file opens in flight at once, so a huge tree doesn't open thousands. */
const WALK_CONCURRENCY = 32;

// The folders of a level are walked in parallel; results keep the order the browser listed them in.
async function walk(
    entry: FileSystemEntry,
    run: ReturnType<typeof createLimiter>
): Promise<FileEntry[]> {
    const path = entry.fullPath.replace(/^\/+/, "");

    if (entry.isFile) {
        // pre-filtering drops these anyway; skipping them here saves opening the file
        if (isSkippedFileName(entry.name, path.split("/").at(-2))) return [];
        return [{ file: await run(() => entryToFile(entry as FileSystemFileEntry)), path }];
    }

    if (entry.isDirectory && !isIgnoredDirPath(path)) {
        const reader = (entry as FileSystemDirectoryEntry).createReader();
        const children = await run(() => readAllEntries(reader));
        return (await Promise.all(children.map((child) => walk(child, run)))).flat();
    }

    return [];
}

/** Must be called synchronously inside the drop handler — DataTransfer items expire after it returns. */
export function getDroppedEntries(dataTransfer: DataTransfer) {
    return Array.from(dataTransfer.items)
        .filter((item) => item.kind === "file")
        .map((item) => item.webkitGetAsEntry())
        .filter((entry): entry is FileSystemEntry => entry !== null);
}

export async function readDroppedEntries(entries: FileSystemEntry[]) {
    const run = createLimiter(WALK_CONCURRENCY);
    return (await Promise.all(entries.map((entry) => walk(entry, run)))).flat();
}
