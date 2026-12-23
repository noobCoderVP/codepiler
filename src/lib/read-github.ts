import { RepoFile } from "@/types/repo";
import type { OnProgress, ReadResult } from "@/store/repo-store";
import { mapLimit } from "./concurrency";
import { trimTrailingSlashes } from "./paths";
import { decodeText, shouldIncludeRepoPath } from "./pre-filter";

/** An import failure whose message is written for the user. */
export class ImportError extends Error {}

export class NotFoundError extends ImportError {}

export class RateLimitError extends ImportError {}

// GitHub's ZIP download doesn't allow cross-origin requests, but the tree API and
// raw.githubusercontent.com do, so the file list comes from the API and each file from raw.
const CONCURRENCY = 8;

/**
 * A /tree/ link can't tell a branch with slashes ("release/v2") from a folder in a branch
 * ("main/src"). Each guess costs one of the 60 anonymous API requests an hour, so only
 * branch names of up to this many segments are tried.
 */
const MAX_REF_SEGMENTS = 4;

type TreeEntry = { path: string; type: string; size?: number };
type TreeResponse = { tree: TreeEntry[]; truncated?: boolean };

export type GitHubLocation = {
    owner: string;
    repo: string;
    /** What follows /tree/ or /blob/: a branch, tag or commit, possibly followed by a path. */
    ref: string | null;
    /** The link points at a single file (/blob/). */
    file: boolean;
};

export function parseGitHubUrl(input: string): GitHubLocation | null {
    const trimmed = input.trim();
    // A line break would fail the match below anyway; returning early lets the query be cut
    // with a plain search instead of /[?#].*$/, which takes seconds on a long run of "#".
    if (/[\n\r\u2028\u2029]/.test(trimmed)) return null;
    const query = trimmed.search(/[?#]/);
    const cleaned = trimTrailingSlashes(query === -1 ? trimmed : trimmed.slice(0, query)).replace(
        /\.git$/,
        ""
    );
    const match =
        /^(?:https?:\/\/)?(?:www\.)?(?:github\.com\/)?([\w.-]+)\/([\w.-]+)(?:\/(tree|blob)\/(.+))?$/.exec(
            cleaned
        );

    if (!match) return null;
    const [, owner, repo, kind, rest] = match;
    const ref = rest ? decodePath(rest) : null;
    // fetch resolves "." and ".." in a URL, which would send the request, and the token with
    // it, to another GitHub address than the repository's
    if ([owner, repo, ...(ref?.split("/") ?? [])].some((part) => part === "." || part === "..")) {
        return null;
    }
    return { owner, repo, ref, file: kind === "blob" };
}

/** A path copied from the address bar, where "my folder" is "my%20folder". */
function decodePath(path: string) {
    try {
        return decodeURIComponent(path);
    } catch {
        // a "%" that was typed rather than encoded
        return path;
    }
}

/**
 * A full github.com repository link. Pasted or dropped text must name github.com, so that
 * text which merely looks like "a/b" never starts an import.
 */
export function isGitHubLink(text: string) {
    return /github\.com\//i.test(text) && parseGitHubUrl(text) !== null;
}

// encodeURIComponent is called directly, not passed to map, so that CodeQL sees the encoding
const encodePath = (path: string) =>
    path
        .split("/")
        .map((part) => encodeURIComponent(part))
        .join("/");

async function getJson(url: string, signal?: AbortSignal, token?: string) {
    let response: Response;

    try {
        response = await fetch(url, {
            headers: {
                Accept: "application/vnd.github+json",
                ...(token ? { Authorization: `Bearer ${token}` } : {})
            },
            signal
        });
    } catch (error) {
        signal?.throwIfAborted();
        throw new ImportError("Couldn't reach GitHub. Check your connection and try again.", {
            cause: error
        });
    }

    if (response.status === 404 || response.status === 422) {
        throw new NotFoundError(
            "Repository or branch not found. Only public repositories can be imported by link; for a private one, download it as a ZIP."
        );
    }
    if (response.status === 403 || response.status === 429) {
        throw new RateLimitError(
            "GitHub's limit for anonymous requests (60 an hour) was reached. Try again later, or download the repository as a ZIP."
        );
    }
    if (!response.ok) throw new ImportError(`GitHub returned an error (${response.status}).`);

    return response.json();
}

/** Splits "main/src/lib" into the ref GitHub knows and the path after it, trying shortest first. */
async function fetchTree(location: GitHubLocation, signal?: AbortSignal, token?: string) {
    const { owner, repo } = location;
    const treeUrl = (ref: string) =>
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodePath(ref)}?recursive=1`;

    if (!location.ref) {
        return {
            tree: (await getJson(treeUrl("HEAD"), signal, token)) as TreeResponse,
            ref: "HEAD",
            path: ""
        };
    }

    const parts = location.ref.split("/");
    const attempts = Math.min(parts.length, MAX_REF_SEGMENTS);

    for (let count = 1; ; count += 1) {
        const ref = parts.slice(0, count).join("/");
        try {
            const tree = (await getJson(treeUrl(ref), signal, token)) as TreeResponse;
            return { tree, ref, path: parts.slice(count).join("/") };
        } catch (error) {
            if (!(error instanceof NotFoundError) || count >= attempts) throw error;
        }
    }
}

async function download(url: string, signal?: AbortSignal) {
    // one retry: a single dropped request shouldn't lose a file
    for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
            const response = await fetch(url, { signal });
            // the connection can also drop here, halfway through the file
            if (response.ok) return new Uint8Array(await response.arrayBuffer());
            if (response.status === 404) return null;
        } catch {
            signal?.throwIfAborted();
        }
    }
    return null;
}

export async function readGitHubRepo(
    input: string,
    onProgress?: OnProgress,
    signal?: AbortSignal,
    /** Called with each file kept, as soon as it is downloaded. */
    onFile?: (file: RepoFile) => void,
    /** Sent to GitHub's API only (not to raw file downloads), for its higher request limit. */
    token?: string
): Promise<ReadResult> {
    const location = parseGitHubUrl(input);

    if (!location) {
        throw new ImportError("Enter a repository as owner/repo or a github.com link.");
    }

    const { owner, repo } = location;
    const { tree, ref, path } = await fetchTree(location, signal, token);

    // A link to one file imports the whole repository; a link to a folder imports that folder.
    const folder = location.file ? "" : path;
    const blobs = tree.tree.filter(
        (entry) => entry.type === "blob" && (!folder || entry.path.startsWith(`${folder}/`))
    );

    if (blobs.length === 0 && folder) {
        throw new ImportError(`The folder "${folder}" wasn't found in ${owner}/${repo}.`);
    }

    const wanted = blobs.filter((entry) =>
        shouldIncludeRepoPath(`${repo}/${entry.path}`, entry.size ?? 0)
    );

    let done = 0;
    let failed = 0;

    const results = await mapLimit(
        wanted,
        CONCURRENCY,
        async (entry): Promise<RepoFile | null> => {
            const bytes = await download(
                `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodePath(ref)}/${encodePath(entry.path)}`,
                signal
            );

            if (bytes === null) failed += 1;
            const content = bytes ? decodeText(bytes) : null;
            const file =
                content === null
                    ? null
                    : {
                          path: `${repo}/${entry.path}`,
                          content,
                          size: entry.size ?? content.length
                      };
            if (file) onFile?.(file);

            done += 1;
            onProgress?.(done, wanted.length);
            return file;
        },
        // stops starting downloads once the import is cancelled
        signal
    );

    const warnings = [
        tree.truncated &&
            "GitHub listed only part of this repository, so some files are missing. Download it as a ZIP to import everything.",
        failed > 0 &&
            `${failed} file${failed === 1 ? "" : "s"} couldn't be downloaded. Import again to retry.`
    ].filter(Boolean);

    return {
        files: results.filter((file): file is RepoFile => file !== null),
        total: blobs.length,
        warning: warnings.length ? warnings.join(" ") : undefined
    };
}
