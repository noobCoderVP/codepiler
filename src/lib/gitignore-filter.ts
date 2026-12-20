import ignore from "ignore";
import { RepoFile } from "@/types/repo";

export function isGitignorePath(path: string) {
    return path === ".gitignore" || path.endsWith("/.gitignore");
}

function getCommonRoot(paths: string[]) {
    const first = paths[0]?.split("/")[0];

    if (!first) return null;

    const shared = paths.every((path) => path.startsWith(`${first}/`));
    return shared ? first : null;
}

/**
 * Tests paths against the .gitignore files added so far. Folder walkers add each folder's
 * .gitignore before looking at its subfolders, so an ignored folder is never even listed;
 * as in git, nothing inside an ignored folder can be re-included.
 *
 * `root` is the project folder every path starts with ("repo"), or null if there is none.
 */
export function createGitignoreMatcher(root: string | null) {
    // Uploaded paths are prefixed with the repository folder name ("repo/src/..."),
    // so the root .gitignore lives at "repo/.gitignore" and its rules are relative to "repo/".
    const prefix = root ? `${root}/` : "";

    // also ignore common directories
    const defaults = ignore().add(["node_modules", ".git", ".next", "dist", "build"]);

    // Every .gitignore applies to the files below its own folder. They are checked from the
    // root down, so a deeper file can re-include (!pattern) what a parent excluded, as in git.
    const matchers: { dir: string; ig: ReturnType<typeof ignore> }[] = [];

    return {
        /** Adds the rules of the .gitignore at `path` ("repo/src/.gitignore"). */
        add(path: string, content: string) {
            matchers.push({ dir: path.slice(0, -".gitignore".length), ig: ignore().add(content) });
            matchers.sort((left, right) => left.dir.length - right.dir.length);
        },

        /** Whether `path` is kept. Folders are tested as folders, so "build/" rules match them. */
        keeps(path: string, isFolder = false) {
            const relative = path.slice(prefix.length);
            // the project folder itself (an empty path would make the ignore library throw)
            if (!relative) return true;

            const suffix = isFolder ? "/" : "";
            if (defaults.ignores(relative + suffix)) return false;

            let ignored = false;

            for (const { dir, ig } of matchers) {
                if (!path.startsWith(dir)) continue;

                const result = ig.test(path.slice(dir.length) + suffix);
                if (result.ignored) ignored = true;
                else if (result.unignored) ignored = false;
            }

            return !ignored;
        }
    };
}

/**
 * A test of whether a path is kept, built from the project's paths and its .gitignore files.
 * Only paths are needed, so it can run before the other files' contents are read.
 */
export function createGitignoreFilter(
    paths: string[],
    gitignores: { path: string; content: string }[]
): (path: string) => boolean {
    const matcher = createGitignoreMatcher(getCommonRoot(paths));
    for (const file of gitignores) matcher.add(file.path, file.content);

    // a deeper .gitignore can't bring back files of an ignored folder, so folders come first
    const folders = new Map<string, boolean>();
    const inKeptFolder = (path: string): boolean => {
        const slash = path.lastIndexOf("/");
        if (slash === -1) return true;
        const folder = path.slice(0, slash);
        let kept = folders.get(folder);
        if (kept === undefined) {
            kept = inKeptFolder(folder) && matcher.keeps(folder, true);
            folders.set(folder, kept);
        }
        return kept;
    };
    return (path) => inKeptFolder(path) && matcher.keeps(path);
}

export function filterGitignore(files: RepoFile[]) {
    const keep = createGitignoreFilter(
        files.map((file) => file.path),
        files.filter((file) => isGitignorePath(file.path))
    );
    return files.filter((file) => keep(file.path));
}
