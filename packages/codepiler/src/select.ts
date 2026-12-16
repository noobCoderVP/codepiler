import picomatch from "picomatch";
import { countText } from "@/lib/count-text";
import { findDependencies } from "@/lib/deps/find-deps";
import { getExtension } from "@/lib/paths";
import { buildMatcher, searchText } from "@/lib/search-core";
import { RepoFile } from "@/types/repo";
import { CodepilerError } from "./errors";
import { grepOptions, PiledFile, SelectOptions } from "./options";
import { normalizePath, withoutRoot, withRoot } from "./paths";

/**
 * What the paths given to pile() point at, without the root: a file, a whole folder ("" is
 * the project), or a glob. A file is matched by name, not as a glob, so "app/[id]/page.tsx"
 * means that file.
 */
export type ScopeEntry = { kind: "file" | "folder" | "glob"; path: string };

// Paths always use "/", so globs match the same way on every system (and in browsers).
const MATCH = { dot: true, windows: false };

export type SelectedFile = { file: RepoFile; reason: PiledFile["reason"]; tokens: number };

/** A test of whether a path (without the root) is inside `scope`; everything is, when it's empty. */
export function scopeMatcher(scope: ScopeEntry[]): (path: string) => boolean {
    if (scope.length === 0) return () => true;
    const files = new Set(scope.filter((e) => e.kind === "file").map((e) => e.path));
    const folders = scope.filter((e) => e.kind === "folder").map((e) => e.path);
    const globs = scope.filter((e) => e.kind === "glob").map((e) => e.path);
    const glob = globs.length > 0 ? picomatch(globs, MATCH) : () => false;
    return (path) =>
        files.has(path) ||
        folders.some((folder) => folder === "" || path.startsWith(`${folder}/`)) ||
        glob(path);
}

const globMatcher = (globs: string[] | undefined) =>
    globs && globs.length > 0 ? picomatch(globs.map(normalizePath), MATCH) : null;

const extensionSet = (list: string[] | undefined) =>
    list && list.length > 0
        ? new Set(list.map((ext) => ext.trim().replace(/^\./, "").toLowerCase()))
        : null;

const byPath = (left: SelectedFile, right: SelectedFile) =>
    left.file.path < right.file.path ? -1 : left.file.path > right.file.path ? 1 : 0;

/**
 * The files of `kept` that go into the prompt, in path order, with their token counts, and
 * the paths left out. In order: paths given, include and exclude globs, extensions, token
 * range, search, then dependencies, which come in whatever those say.
 */
export function selectFiles(
    kept: RepoFile[],
    root: string,
    options: SelectOptions,
    scope: ScopeEntry[] = []
): { selected: SelectedFile[]; filtered: string[] } {
    const inScope = scopeMatcher(scope);
    const include = globMatcher(options.include);
    const exclude = globMatcher(options.exclude);
    const extensions = extensionSet(options.extensions);
    const excludedExtensions = extensionSet(options.excludeExtensions);
    const { minTokens, maxTokens } = options;
    let matcher: RegExp | null = null;
    if (options.grep !== undefined) {
        const built = buildMatcher(grepOptions(options.grep));
        // checkOptions has already rejected an expression that doesn't parse
        if (!("error" in built)) matcher = built;
    }

    const tokens = new Map<string, number>();
    const count = (file: RepoFile) => {
        let found = tokens.get(file.path);
        if (found === undefined) {
            found = countText(file.content);
            tokens.set(file.path, found);
        }
        return found;
    };

    const chosen: RepoFile[] = [];
    const filtered: string[] = [];
    for (const file of kept) {
        const path = withoutRoot(file.path, root);
        const ext = getExtension(path);
        let keep =
            inScope(path) &&
            (!include || include(path)) &&
            !exclude?.(path) &&
            (!extensions || extensions.has(ext)) &&
            !excludedExtensions?.has(ext);
        if (keep && (minTokens !== undefined || maxTokens !== undefined)) {
            const n = count(file);
            keep = n >= (minTokens ?? 0) && n <= (maxTokens ?? Infinity);
        }
        if (keep && matcher) keep = searchText(file.content, matcher, 1).count > 0;

        if (keep) chosen.push(file);
        else filtered.push(file.path);
    }

    const reasons = new Map<string, PiledFile["reason"]>(chosen.map((f) => [f.path, "selected"]));
    for (const path of Object.keys(options.ranges ?? {})) {
        if (!reasons.has(withRoot(path, root))) {
            throw new CodepilerError(
                "BAD_OPTION",
                `There's a line range for ${normalizePath(path)}, but it isn't among the chosen files.`
            );
        }
    }

    const start = chosen.map((f) => f.path);
    const add = (paths: string[], reason: PiledFile["reason"]) => {
        for (const path of paths) if (!reasons.has(path)) reasons.set(path, reason);
    };
    if (options.deps && start.length > 0) {
        add(
            findDependencies(kept, start, { depth: options.deps, direction: "imports" }),
            "dependency"
        );
    }
    if (options.dependents && start.length > 0) {
        add(
            findDependencies(kept, start, { depth: options.dependents, direction: "importedBy" }),
            "dependent"
        );
    }

    const files = new Map(kept.map((f) => [f.path, f]));
    const selected = [...reasons].map(([path, reason]) => {
        const file = files.get(path)!;
        return { file, reason, tokens: count(file) };
    });
    return {
        selected: selected.sort(byPath),
        filtered: filtered.filter((path) => !reasons.has(path))
    };
}
