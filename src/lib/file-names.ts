/**
 * Checks a path typed for a new or renamed file, relative to the project's folder `root`
 * (empty when files have no shared folder). Returns the file's full path, or what is wrong.
 */
export function checkNewPath(
    typed: string,
    root: string,
    paths: readonly string[]
): { path: string } | { error: string } {
    const relative = typed.trim();
    if (!relative) return { error: "Type a name for the file." };
    if (relative.includes("\\")) return { error: "Use / between folders." };
    if (relative.startsWith("/") || relative.endsWith("/")) {
        return { error: "A file name can't start or end with /." };
    }
    const parts = relative.split("/");
    if (parts.some((part) => part === "" || part === "." || part === "..")) {
        return { error: "Use plain folder names, without empty, . or .. parts." };
    }

    const path = root ? `${root}/${relative}` : relative;
    for (const existing of paths) {
        if (existing === path) return { error: "A file with this name already exists." };
        if (existing.startsWith(`${path}/`)) return { error: "A folder with this name exists." };
        if (path.startsWith(`${existing}/`)) {
            return {
                error: `${existing.slice(existing.lastIndexOf("/") + 1)} is a file, not a folder.`
            };
        }
    }
    return { path };
}

/** `path`, or if it is taken "name (2).ext", "name (3).ext" and so on. */
export function freePath(path: string, taken: (path: string) => boolean): string {
    if (!taken(path)) return path;
    const slash = path.lastIndexOf("/") + 1;
    const dot = path.lastIndexOf(".");
    // a leading dot, as in .env, starts the name rather than the extension
    const split = dot > slash ? dot : path.length;
    for (let n = 2; ; n++) {
        const candidate = `${path.slice(0, split)} (${n})${path.slice(split)}`;
        if (!taken(candidate)) return candidate;
    }
}

/** The folder all files share as their first part, or "" when they don't share one. */
export function projectRoot(paths: readonly string[]): string {
    const first = paths[0]?.split("/")[0] ?? "";
    return first && paths.every((path) => path.startsWith(`${first}/`)) ? first : "";
}
