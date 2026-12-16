import { isAbsolute, relative, resolve, sep } from "node:path";
import picomatch from "picomatch";
import { isGitHubLink } from "@/lib/read-github";
import { CodepilerError } from "./errors";
import { LineRange } from "./options";
import { normalizePath } from "./paths";
import { ScopeEntry } from "./select";

/** A path argument: the path, and the lines asked for with a trailing ":10-50" or ":42". */
export type PathArg = { path: string; range?: LineRange };

/**
 * Splits off a trailing line range. Only digits at the very end count, so a Windows path such
 * as "C:\code\a.ts" is still a path.
 */
export function parsePathArg(arg: string): PathArg {
    const match = /^(.+?):(\d+)(?:-(\d+))?$/.exec(arg);
    if (!match) return { path: arg };
    const start = Number(match[2]);
    return { path: match[1], range: { start, end: match[3] ? Number(match[3]) : start } };
}

export const isGitHubSource = (path: string) => isGitHubLink(path);

export const isZipPath = (path: string) => /\.zip$/i.test(path);

export const isGlob = (path: string) => picomatch.scan(path).isGlob;

/**
 * `path` relative to `root`, with forward slashes ("" for the root itself). Throws BAD_SOURCE
 * for a path outside it. Relative paths are taken from `base`.
 */
export function toRootRelative(root: string, path: string, base = root): string {
    const absolute = isAbsolute(path) ? path : resolve(base, path);
    const inside = relative(root, absolute);
    if (inside === ".." || inside.startsWith(`..${sep}`) || isAbsolute(inside)) {
        throw new CodepilerError(
            "BAD_SOURCE",
            `"${path}" is outside the project folder ${root}. Pick a parent folder as the root (--root).`
        );
    }
    return normalizePath(inside.split(sep).join("/"));
}

/**
 * The scope and line ranges for root-relative path arguments. `kindOf` says whether a path
 * is a file or a folder of the project, or null when there's no such path.
 */
export function buildScope(
    args: PathArg[],
    kindOf: (path: string) => "file" | "folder" | null
): { scope: ScopeEntry[]; ranges: Record<string, LineRange> } {
    const scope: ScopeEntry[] = [];
    const ranges: Record<string, LineRange> = {};

    for (const { path, range } of args) {
        const kind = path === "" ? "folder" : kindOf(path);
        if (kind === null && !isGlob(path)) {
            throw new CodepilerError("BAD_SOURCE", `"${path}" wasn't found in the project.`);
        }
        if (range) {
            if (kind !== "file") {
                throw new CodepilerError(
                    "BAD_OPTION",
                    `Lines can only be chosen in a file, and "${path}" isn't one.`
                );
            }
            ranges[path] = range;
        }
        scope.push({ kind: kind ?? "glob", path });
    }

    // "." alone, or with other paths, means the whole project
    return { scope: scope.some((e) => e.kind === "folder" && e.path === "") ? [] : scope, ranges };
}
