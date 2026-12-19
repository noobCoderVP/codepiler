import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { ImportError, NotFoundError, RateLimitError, readGitHubRepo } from "@/lib/read-github";
import { readZipFile } from "@/lib/read-zip";
import { RepoFile } from "@/types/repo";
import { CodepilerError } from "./errors";
import { ReadOptions } from "./read-disk";

// The app's zip and GitHub readers apply its own filters as they read (secret files, binary
// files, files over 200 KB), so options can only make these sources stricter, not looser.

export type ReadArchive = { root: string; files: RepoFile[]; warnings: string[] };

const rootOf = (files: RepoFile[], fallback: string) => files[0]?.path.split("/")[0] ?? fallback;

function asCodepilerError(error: unknown, signal: AbortSignal | undefined): never {
    if (signal?.aborted) {
        throw new CodepilerError("ABORTED", "Stopped before the files were all read.", {
            cause: error
        });
    }
    throw error;
}

async function readZipBytes(path: string) {
    try {
        return await readFile(path);
    } catch (error) {
        throw new CodepilerError("BAD_SOURCE", `Couldn't read the zip file "${path}".`, {
            cause: error
        });
    }
}

/** The text files in a zip, given as a path or as its bytes. */
export async function readZipArchive(
    source: string | Uint8Array,
    options: ReadOptions = {}
): Promise<ReadArchive> {
    const bytes = typeof source === "string" ? await readZipBytes(source) : source;
    const name = typeof source === "string" ? basename(source) : "project.zip";

    try {
        // Node 22 has File, which the app's reader takes
        const result = await readZipFile(
            new File([bytes as Uint8Array<ArrayBuffer>], name),
            options.onProgress,
            options.signal
        );
        return {
            root: rootOf(result.files, name.replace(/\.zip$/i, "")),
            files: result.files,
            warnings: result.warning ? [result.warning] : []
        };
    } catch (error) {
        if (error instanceof CodepilerError) throw error;
        if (!options.signal?.aborted) {
            throw new CodepilerError("BAD_SOURCE", `"${name}" couldn't be read as a zip file.`, {
                cause: error
            });
        }
        return asCodepilerError(error, options.signal);
    }
}

/** The text files of a public GitHub repo, or of one folder of it. */
export async function readGitHubSource(
    url: string,
    options: ReadOptions & { token?: string } = {}
): Promise<ReadArchive> {
    try {
        const result = await readGitHubRepo(
            url,
            options.onProgress,
            options.signal,
            undefined,
            options.token
        );
        return {
            root: rootOf(result.files, "project"),
            files: result.files,
            warnings: result.warning ? [result.warning] : []
        };
    } catch (error) {
        // the app's messages suggest the website's ZIP import; in a terminal there's a token
        if (error instanceof NotFoundError) {
            throw new CodepilerError(
                "GITHUB",
                "Repository or branch not found. For a private repository, clone it and pile the folder.",
                { cause: error }
            );
        }
        if (error instanceof RateLimitError) {
            throw new CodepilerError(
                "GITHUB",
                "GitHub's limit for requests was reached. Set GITHUB_TOKEN to a token to raise it, or try again later.",
                { cause: error }
            );
        }
        if (error instanceof ImportError) {
            throw new CodepilerError("GITHUB", error.message, { cause: error });
        }
        return asCodepilerError(error, options.signal);
    }
}
