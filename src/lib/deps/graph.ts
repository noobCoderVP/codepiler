import type { FileDeps } from "./deps-index";

/** For each file, the files that import it, in path order. */
export function invertDeps(deps: Record<string, FileDeps>): Record<string, string[]> {
    const importedBy: Record<string, string[]> = {};
    for (const [path, entry] of Object.entries(deps)) {
        if ("error" in entry) continue;
        for (const target of entry.imports) (importedBy[target] ??= []).push(path);
    }
    for (const list of Object.values(importedBy)) list.sort();
    return importedBy;
}

const importsIn = (entry: FileDeps | undefined) =>
    entry && !("error" in entry) ? entry.imports : [];

/**
 * `importedBy` after the files in `changed` replaced their entries in `before`. Only the lists
 * of files whose importers changed are copied, so an edit doesn't rebuild the whole map.
 */
export function patchImportedBy(
    importedBy: Record<string, string[]>,
    before: Record<string, FileDeps>,
    changed: Record<string, FileDeps>
): Record<string, string[]> {
    const next = { ...importedBy };
    for (const [path, entry] of Object.entries(changed)) {
        const now = new Set(importsIn(entry));
        for (const target of importsIn(before[path])) {
            if (now.has(target)) continue;
            const rest = (next[target] ?? []).filter((p) => p !== path);
            if (rest.length > 0) next[target] = rest;
            else delete next[target];
        }
        for (const target of now) {
            const list = next[target] ?? [];
            if (!list.includes(path)) next[target] = [...list, path].sort();
        }
    }
    return next;
}

/** The files reached from `start` within `depth` steps, nearest first, without `start` itself. */
export function collectDeps(next: (path: string) => string[], start: string, depth: number) {
    const seen = new Set([start]);
    let level = [start];
    for (let step = 0; step < depth && level.length > 0; step++) {
        const following: string[] = [];
        for (const path of level) {
            for (const target of next(path)) {
                if (seen.has(target)) continue;
                seen.add(target);
                following.push(target);
            }
        }
        level = following;
    }
    seen.delete(start);
    return [...seen];
}
