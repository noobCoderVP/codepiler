import { createLimiter } from "./concurrency";
import { createGitignoreMatcher } from "./gitignore-filter";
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

type Walk = {
    run: ReturnType<typeof createLimiter>;
    gitignore: ReturnType<typeof createGitignoreMatcher>;
    /** The project folder, or null when several things were dropped. */
    root: string | null;
};

// The folders of a level are walked in parallel; results keep the order the browser listed them in.
async function walk(entry: FileSystemEntry, context: Walk): Promise<FileEntry[]> {
    const { run, gitignore, root } = context;
    const path = entry.fullPath.replace(/^\/+/, "");

    if (entry.isFile) {
        // pre-filtering drops these anyway; skipping them here saves opening the file
        if (isSkippedFileName(entry.name, path.split("/").at(-2)) || !gitignore.keeps(path)) {
            return [];
        }
        return [{ file: await run(() => entryToFile(entry as FileSystemFileEntry)), path }];
    }

    // the project folder itself is opened whatever its name, e.g. "build"
    const ignored = path !== root && isIgnoredDirPath(path);
    if (entry.isDirectory && !ignored && gitignore.keeps(path, true)) {
        const reader = (entry as FileSystemDirectoryEntry).createReader();
        const children = await run(() => readAllEntries(reader));

        // this folder's .gitignore first, so its rules apply to everything below it; it is
        // kept even if ignored itself, as the reader rebuilds the rules from these files
        const ignoreEntry = children.find((child) => child.isFile && child.name === ".gitignore");
        const own: FileEntry[] = [];
        if (ignoreEntry) {
            const file = await run(() => entryToFile(ignoreEntry as FileSystemFileEntry));
            gitignore.add(`${path}/.gitignore`, await file.text());
            own.push({ file, path: `${path}/.gitignore` });
        }

        const rest = children.filter((child) => child !== ignoreEntry);
        return own.concat((await Promise.all(rest.map((child) => walk(child, context)))).flat());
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
    // one dropped folder is the project folder; loose files or several folders have none
    const root = entries.length === 1 && entries[0].isDirectory ? entries[0].name : null;
    const context = {
        run: createLimiter(WALK_CONCURRENCY),
        gitignore: createGitignoreMatcher(root),
        root
    };
    return (await Promise.all(entries.map((entry) => walk(entry, context)))).flat();
}
