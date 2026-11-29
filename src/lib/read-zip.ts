import JSZip from "jszip";
import { RepoFile } from "@/types/repo";
import type { OnProgress } from "@/store/repo-store";
import { decodeText, MAX_FILE_SIZE, shouldIncludeRepoPath } from "./pre-filter";
import { yieldToBrowser } from "./read-files";

const YIELD_EVERY = 20;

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

export async function readZipFile(
    file: File,
    onProgress?: OnProgress
): Promise<{ files: RepoFile[]; total: number }> {
    const zip = await JSZip.loadAsync(file);
    const zipEntries = Object.values(zip.files).filter((entry) => !entry.dir);
    const normalizedPaths = zipEntries.map((entry) => normalizeZipPath(entry.name));

    const firstSegments = new Set(
        normalizedPaths.map((path) => path.split("/")[0]).filter((segment) => Boolean(segment))
    );

    const hasCommonRoot =
        firstSegments.size === 1 && normalizedPaths.every((path) => path.includes("/"));
    const repoRoot = escapeRootName(file.name);

    const files: RepoFile[] = [];

    for (let index = 0; index < zipEntries.length; index += 1) {
        const entry = zipEntries[index];
        const rawPath = normalizedPaths[index];
        const path = hasCommonRoot ? rawPath : `${repoRoot}/${rawPath}`;

        if (shouldIncludeRepoPath(path, declaredSize(entry) ?? 0)) {
            const bytes = await entry.async("uint8array");
            const content = bytes.length <= MAX_FILE_SIZE ? decodeText(bytes) : null;

            if (content !== null) files.push({ path, content, size: bytes.length });
        }

        onProgress?.(index + 1, zipEntries.length);

        if ((index + 1) % YIELD_EVERY === 0) {
            await yieldToBrowser();
        }
    }

    return { files, total: zipEntries.length };
}
