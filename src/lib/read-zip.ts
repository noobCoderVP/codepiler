import JSZip from "jszip";
import { RepoFile } from "@/types/repo";
import type { OnProgress, ReadResult } from "@/store/repo-store";
import { createGitignoreFilter, isGitignorePath } from "./gitignore-filter";
import { decodeText, MAX_FILE_SIZE, shouldIncludeRepoPath } from "./pre-filter";
import { YIELD_EVERY, yieldToBrowser } from "./read-files";

function normalizeZipPath(path: string) {
    return path.replace(/\\/g, "/").replace(/^\/+/, "");
}

function escapeRootName(name: string) {
    return name.replace(/\.zip$/i, "").trim() || "repository";
}

// JSZip has no public API for an entry's size before inflating it. The internal field lets
// oversized files be skipped without decompressing them; the length check after inflating
// still applies if a future JSZip version drops it.
function declaredSize(entry: JSZip.JSZipObject) {
    return (entry as JSZip.JSZipObject & { _data?: { uncompressedSize?: number } })._data
        ?.uncompressedSize;
}

async function inflateText(entry: JSZip.JSZipObject) {
    const bytes = await entry.async("uint8array");
    const content = bytes.length <= MAX_FILE_SIZE ? decodeText(bytes) : null;
    return content === null ? null : { content, size: bytes.length };
}

export async function readZipFile(
    file: File,
    onProgress?: OnProgress,
    signal?: AbortSignal,
    /** Called with each file kept, as soon as it is read. */
    onFile?: (file: RepoFile) => void
): Promise<ReadResult> {
    // an ArrayBuffer rather than the File itself: JSZip only reads Blobs in browsers
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    // macOS adds a __MACOSX folder of metadata beside the project, which would hide its root
    const zipEntries = Object.values(zip.files).filter(
        (entry) => !entry.dir && !normalizeZipPath(entry.name).startsWith("__MACOSX/")
    );
    const normalizedPaths = zipEntries.map((entry) => normalizeZipPath(entry.name));

    const firstSegments = new Set(
        normalizedPaths.map((path) => path.split("/")[0]).filter((segment) => Boolean(segment))
    );

    const hasCommonRoot =
        firstSegments.size === 1 && normalizedPaths.every((path) => path.includes("/"));
    const repoRoot = escapeRootName(file.name);

    const candidates = zipEntries
        .map((entry, index) => ({
            entry,
            path: hasCommonRoot ? normalizedPaths[index] : `${repoRoot}/${normalizedPaths[index]}`
        }))
        .filter(({ entry, path }) => shouldIncludeRepoPath(path, declaredSize(entry) ?? 0));

    // .gitignore files first, so the files they exclude are never decompressed
    const gitignores: { path: string; content: string }[] = [];
    for (const { entry, path } of candidates) {
        if (!isGitignorePath(path)) continue;
        const text = await inflateText(entry);
        if (text) gitignores.push({ path, content: text.content });
    }
    const keep = createGitignoreFilter(
        candidates.map((candidate) => candidate.path),
        gitignores
    );
    const wanted = candidates.filter((candidate) => keep(candidate.path));

    const files: RepoFile[] = [];

    for (let index = 0; index < wanted.length; index += 1) {
        signal?.throwIfAborted();

        const { entry, path } = wanted[index];
        const text = await inflateText(entry);
        if (text) {
            const repoFile = { path, ...text };
            files.push(repoFile);
            onFile?.(repoFile);
        }

        onProgress?.(index + 1, wanted.length);

        if ((index + 1) % YIELD_EVERY === 0) {
            await yieldToBrowser();
        }
    }

    return { files, total: zipEntries.length, gitignoreApplied: true };
}
