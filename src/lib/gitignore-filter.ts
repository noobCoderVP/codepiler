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
 * A test of whether a path is kept, built from the project's paths and its .gitignore files.
 * Only paths are needed, so it can run before the other files' contents are read.
 */
export function createGitignoreFilter(
    paths: string[],
    gitignores: { path: string; content: string }[]
): (path: string) => boolean {
    // Uploaded paths are prefixed with the repository folder name ("repo/src/..."),
    // so the root .gitignore lives at "repo/.gitignore" and its rules are relative to "repo/".
    const root = getCommonRoot(paths);
    const prefix = root ? `${root}/` : "";

    // also ignore common directories
    const defaults = ignore().add(["node_modules", ".git", ".next", "dist", "build"]);

    // Every .gitignore applies to the files below its own folder. They are checked from the
    // root down, so a deeper file can re-include (!pattern) what a parent excluded, as in git.
    const matchers = gitignores
        .map((file) => ({
            dir: file.path.slice(0, -".gitignore".length),
            ig: ignore().add(file.content)
        }))
        .sort((left, right) => left.dir.length - right.dir.length);

    return (path) => {
        if (defaults.ignores(path.slice(prefix.length))) return false;

        let ignored = false;

        for (const { dir, ig } of matchers) {
            if (!path.startsWith(dir)) continue;

            const result = ig.test(path.slice(dir.length));
            if (result.ignored) ignored = true;
            else if (result.unignored) ignored = false;
        }

        return !ignored;
    };
}

export function filterGitignore(files: RepoFile[]) {
    const keep = createGitignoreFilter(
        files.map((file) => file.path),
        files.filter((file) => isGitignorePath(file.path))
    );
    return files.filter((file) => keep(file.path));
}
