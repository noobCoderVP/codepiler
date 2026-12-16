import { createGitignoreFilter, isGitignorePath } from "@/lib/gitignore-filter";
import { isIgnoredDirPath, isSecretFile, isSkippedFileName } from "@/lib/pre-filter";
import { getExtension } from "@/lib/paths";
import { RepoFile } from "@/types/repo";
import { DEFAULT_MAX_FILE_SIZE, FilterOptions, SkipReason, Skipped } from "./options";

/**
 * Why a file is skipped by its path alone, or null. `path` starts with the project folder.
 * The project folder itself is never an ignored folder, so a project named "build" still works.
 */
export function skipReasonByName(path: string, options: FilterOptions): SkipReason | null {
    const defaults = options.defaultIgnores !== false;
    const parts = path.split("/");
    const fileName = parts.at(-1) ?? "";
    const parent = parts.at(-2);

    if (defaults) {
        for (let end = 2; end < parts.length; end++) {
            if (isIgnoredDirPath(parts.slice(0, end).join("/"))) return "ignored-folder";
        }
    }

    const name = fileName.toLowerCase();
    const secret = isSecretFile(name, getExtension(name), parent?.toLowerCase());
    if (secret && !options.includeSecretFiles) return "secret-file";
    if (defaults && !secret && isSkippedFileName(fileName, parent)) return "binary";
    return null;
}

export function isTooLarge(size: number, options: FilterOptions) {
    return size > (options.maxFileSize ?? DEFAULT_MAX_FILE_SIZE);
}

/**
 * Splits files into those kept and those skipped, with the first rule that skipped each:
 * ignored folder, secret file, binary or generated file, size, then .gitignore.
 */
export function filterFiles(
    files: RepoFile[],
    options: FilterOptions
): { kept: RepoFile[]; skipped: Skipped[] } {
    const kept: RepoFile[] = [];
    const skipped: Skipped[] = [];

    for (const file of files) {
        const reason =
            skipReasonByName(file.path, options) ??
            (isTooLarge(file.size, options) ? "too-large" : null);
        if (reason) skipped.push({ path: file.path, reason });
        else kept.push(file);
    }

    if (options.gitignore === false) return { kept, skipped };

    const keep = createGitignoreFilter(
        files.map((file) => file.path),
        kept.filter((file) => isGitignorePath(file.path))
    );
    const notIgnored: RepoFile[] = [];
    for (const file of kept) {
        if (keep(file.path)) notIgnored.push(file);
        else skipped.push({ path: file.path, reason: "gitignore" });
    }
    return { kept: notIgnored, skipped };
}
