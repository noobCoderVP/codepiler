import ignore from "ignore";
import { RepoFile } from "@/types/repo";

function getCommonRoot(files: RepoFile[]) {
    const first = files[0]?.path.split("/")[0];

    if (!first) return null;

    const shared = files.every((file) => file.path.startsWith(`${first}/`));
    return shared ? first : null;
}

export function filterGitignore(files: RepoFile[]) {
    // Uploaded paths are prefixed with the repository folder name ("repo/src/..."),
    // so the root .gitignore lives at "repo/.gitignore" and its rules are relative to "repo/".
    const root = getCommonRoot(files);
    const prefix = root ? `${root}/` : "";

    // also ignore common directories
    const defaults = ignore().add(["node_modules", ".git", ".next", "dist", "build"]);

    // Every .gitignore applies to the files below its own folder. They are checked from the
    // root down, so a deeper file can re-include (!pattern) what a parent excluded, as in git.
    const matchers = files
        .filter((file) => file.path === ".gitignore" || file.path.endsWith("/.gitignore"))
        .map((file) => ({
            dir: file.path.slice(0, -".gitignore".length),
            ig: ignore().add(file.content)
        }))
        .sort((left, right) => left.dir.length - right.dir.length);

    return files.filter((file) => {
        if (defaults.ignores(file.path.slice(prefix.length))) return false;

        let ignored = false;

        for (const { dir, ig } of matchers) {
            if (!file.path.startsWith(dir)) continue;

            const result = ig.test(file.path.slice(dir.length));
            if (result.ignored) ignored = true;
            else if (result.unignored) ignored = false;
        }

        return !ignored;
    });
}
