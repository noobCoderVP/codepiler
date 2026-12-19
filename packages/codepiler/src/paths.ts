import { trimTrailingSlashes } from "@/lib/paths";

// Inside the pipeline every path starts with the project folder ("repo/src/a.ts"), as the
// app's filters, .gitignore matcher and import resolver expect. Users see paths without it.

/** `path` with forward slashes, without a leading "./" or "/". */
export function normalizePath(path: string) {
    return trimTrailingSlashes(path.replace(/\\/g, "/").replace(/^(\.\/|\/)+/, ""));
}

export function withRoot(path: string, root: string) {
    return `${root}/${normalizePath(path)}`;
}

export function withoutRoot(path: string, root: string) {
    return path.startsWith(`${root}/`) ? path.slice(root.length + 1) : path;
}
