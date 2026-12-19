import { opendir, readFile, stat } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { mapLimit } from "@/lib/concurrency";
import { createGitignoreMatcher } from "@/lib/gitignore-filter";
import { decodeText, isIgnoredDirPath } from "@/lib/pre-filter";
import { RepoFile } from "@/types/repo";
import { CodepilerError } from "./errors";
import { isTooLarge, skipReasonByName } from "./filter";
import { FilterOptions, Skipped } from "./options";

/** Enough reads at once to hide disk latency, few enough to keep memory low. */
const READ_CONCURRENCY = 32;

export type ReadOptions = FilterOptions & {
    signal?: AbortSignal;
    onProgress?: (done: number, total: number) => void;
};

export type ReadFolder = { root: string; files: RepoFile[]; skipped: Skipped[] };

function aborted(signal: AbortSignal | undefined) {
    if (signal?.aborted) {
        throw new CodepilerError("ABORTED", "Stopped before the files were all read.", {
            cause: signal.reason
        });
    }
}

/**
 * Reads the text files of the folder `folder`, with paths that start with its name and use
 * "/" on every system. The cheap checks come first: an ignored or .gitignore'd folder is
 * never entered, and a file is skipped by name or size before it is opened. Links to folders
 * aren't followed, as in git, so a link back up can't loop.
 *
 * Files that `wanted` (given paths with the root) turns down are listed as filtered and never
 * opened, so piling one folder of a large project doesn't read the rest.
 */
export async function readFolder(
    folder: string,
    options: ReadOptions = {},
    wanted?: (path: string) => boolean
): Promise<ReadFolder> {
    const absolute = resolve(folder);
    const info = await stat(absolute).catch(() => null);
    if (!info?.isDirectory()) {
        throw new CodepilerError("BAD_SOURCE", `"${folder}" is not a folder.`);
    }

    const root = basename(absolute) || "project";
    const gitignore = options.gitignore !== false ? createGitignoreMatcher(root) : null;
    const skipped: Skipped[] = [];
    const toRead: { absolute: string; path: string; size: number | null }[] = [];

    const walk = async (dir: string, path: string) => {
        aborted(options.signal);
        const entries = [];
        for await (const entry of await opendir(dir)) entries.push(entry);

        // this folder's .gitignore rules apply to everything listed beside it
        const ignoreFile = entries.find((e) => e.name === ".gitignore" && e.isFile());
        if (gitignore && ignoreFile) {
            gitignore.add(`${path}/.gitignore`, await readFile(join(dir, ".gitignore"), "utf8"));
        }

        for (const entry of entries) {
            const entryPath = `${path}/${entry.name}`;
            const entryAbsolute = join(dir, entry.name);
            const isFolder = entry.isDirectory();
            let size: number | null = null;
            if (entry.isSymbolicLink()) {
                const target = await stat(entryAbsolute).catch(() => null);
                if (!target?.isFile()) continue;
                size = target.size;
            } else if (!isFolder && !entry.isFile()) {
                continue;
            }

            if (isFolder) {
                if (options.defaultIgnores !== false && isIgnoredDirPath(entryPath)) {
                    skipped.push({ path: `${entryPath}/`, reason: "ignored-folder" });
                } else if (gitignore && !gitignore.keeps(entryPath, true)) {
                    skipped.push({ path: `${entryPath}/`, reason: "gitignore" });
                } else {
                    await walk(entryAbsolute, entryPath);
                }
                continue;
            }

            const reason = skipReasonByName(entryPath, options);
            if (reason) {
                skipped.push({ path: entryPath, reason });
                continue;
            }
            if (gitignore && !gitignore.keeps(entryPath)) {
                skipped.push({ path: entryPath, reason: "gitignore" });
                continue;
            }
            if (wanted && !wanted(entryPath)) {
                skipped.push({ path: entryPath, reason: "filtered" });
                continue;
            }
            // the size is checked in the read pool below, where the stat calls run in parallel
            toRead.push({ absolute: entryAbsolute, path: entryPath, size });
        }
    };
    await walk(absolute, root);

    let done = 0;
    let read: (RepoFile | null)[];
    try {
        read = await mapLimit(
            toRead,
            READ_CONCURRENCY,
            async ({ absolute: file, path, size: known }) => {
                const size = known ?? (await stat(file)).size;
                const tooLarge = isTooLarge(size, options);
                const content = tooLarge ? null : decodeText(await readFile(file));
                done += 1;
                options.onProgress?.(done, toRead.length);
                if (content === null)
                    skipped.push({ path, reason: tooLarge ? "too-large" : "binary" });
                return content === null ? null : { path, content, size };
            },
            options.signal
        );
    } catch (error) {
        aborted(options.signal);
        throw error;
    }

    const files = read.filter((file): file is RepoFile => file !== null);
    files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
    return { root, files, skipped };
}
