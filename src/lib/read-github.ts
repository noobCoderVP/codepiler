import { RepoFile } from "@/types/repo";
import type { OnProgress } from "@/store/repo-store";
import { decodeText, shouldIncludeRepoPath } from "./pre-filter";

/** An import failure whose message is written for the user. */
export class ImportError extends Error {}

// GitHub's ZIP download doesn't allow cross-origin requests, but the tree API and
// raw.githubusercontent.com do, so the file list comes from the API and each file from raw.
const CONCURRENCY = 8;

type TreeEntry = { path: string; type: string; size?: number };

export function parseGitHubUrl(input: string) {
    const cleaned = input
        .trim()
        .replace(/[?#].*$/, "")
        .replace(/\/+$/, "")
        .replace(/\.git$/, "");
    const match =
        /^(?:https?:\/\/)?(?:www\.)?(?:github\.com\/)?([\w.-]+)\/([\w.-]+)(?:\/tree\/(.+))?$/.exec(
            cleaned
        );

    if (!match) return null;
    return { owner: match[1], repo: match[2], ref: match[3] ?? null };
}

/**
 * A full github.com repository link. Pasted or dropped text must name github.com, so that
 * text which merely looks like "a/b" never starts an import.
 */
export function isGitHubLink(text: string) {
    return /github\.com\//i.test(text) && parseGitHubUrl(text) !== null;
}

const encodePath = (path: string) => path.split("/").map(encodeURIComponent).join("/");

async function getJson(url: string) {
    let response: Response;

    try {
        response = await fetch(url, { headers: { Accept: "application/vnd.github+json" } });
    } catch {
        throw new ImportError("Couldn't reach GitHub. Check your connection and try again.");
    }

    if (response.status === 404 || response.status === 422) {
        throw new ImportError(
            "Repository or branch not found. Only public repositories can be imported by link; for a private one, download it as a ZIP."
        );
    }
    if (response.status === 403 || response.status === 429) {
        throw new ImportError(
            "GitHub's limit for anonymous requests (60 an hour) was reached. Try again later, or download the repository as a ZIP."
        );
    }
    if (!response.ok) throw new ImportError(`GitHub returned an error (${response.status}).`);

    return response.json();
}

export async function readGitHubRepo(
    input: string,
    onProgress?: OnProgress
): Promise<{ files: RepoFile[]; total: number }> {
    const parsed = parseGitHubUrl(input);

    if (!parsed) {
        throw new ImportError("Enter a repository as owner/repo or a github.com link.");
    }

    const { owner, repo } = parsed;
    const ref = encodePath(parsed.ref ?? "HEAD");
    const tree = await getJson(
        `https://api.github.com/repos/${owner}/${repo}/git/trees/${ref}?recursive=1`
    );

    // For very large repositories GitHub truncates the listing; what it lists is still imported.
    const blobs = (tree.tree as TreeEntry[]).filter((entry) => entry.type === "blob");
    const wanted = blobs.filter((entry) =>
        shouldIncludeRepoPath(`${repo}/${entry.path}`, entry.size ?? 0)
    );

    const results: (RepoFile | null)[] = new Array(wanted.length).fill(null);
    let next = 0;
    let done = 0;

    const download = async () => {
        while (next < wanted.length) {
            const index = next++;
            const entry = wanted[index];
            const response = await fetch(
                `https://raw.githubusercontent.com/${owner}/${repo}/${ref}/${encodePath(entry.path)}`
            ).catch(() => null);

            const content = response?.ok
                ? decodeText(new Uint8Array(await response.arrayBuffer()))
                : null;
            if (content !== null) {
                results[index] = {
                    path: `${repo}/${entry.path}`,
                    content,
                    size: entry.size ?? content.length
                };
            }

            done += 1;
            onProgress?.(done, wanted.length);
        }
    };

    await Promise.all(Array.from({ length: CONCURRENCY }, download));

    return {
        files: results.filter((file): file is RepoFile => file !== null),
        total: blobs.length
    };
}
