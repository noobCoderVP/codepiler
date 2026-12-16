import { createDepsIndex } from "./deps-index";
import { collectDeps, invertDeps } from "./graph";
import { depLanguage, isDepConfig } from "./languages";

/**
 * The files reached from `start` by following imports (or importers) up to `depth` steps,
 * nearest first, without the start files themselves. Every path starts with the project
 * folder ("repo/src/a.ts"), as the import resolver expects.
 */
export function findDependencies(
    files: { path: string; content: string }[],
    start: string[],
    { depth, direction }: { depth: number; direction: "imports" | "importedBy" }
): string[] {
    const index = createDepsIndex();
    const read = files
        .filter((file) => depLanguage(file.path) !== null || isDepConfig(file.path))
        .map(({ path, content }) => ({ path, content }));
    index.setFiles(
        read,
        files.map((file) => file.path)
    );
    const { deps } = index.result();

    let next: (path: string) => string[];
    if (direction === "imports") {
        next = (path) => {
            const entry = deps[path];
            return entry && !("error" in entry) ? entry.imports : [];
        };
    } else {
        const importedBy = invertDeps(deps);
        next = (path) => importedBy[path] ?? [];
    }

    const starts = new Set(start);
    const found = new Set<string>();
    for (const path of start) {
        for (const reached of collectDeps(next, path, depth)) {
            if (!starts.has(reached)) found.add(reached);
        }
    }
    return [...found];
}
