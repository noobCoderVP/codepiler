import { collectDeps } from "@/lib/deps/graph";
import { depLanguage } from "@/lib/deps/languages";
import { getExtension } from "@/lib/paths";
import { formatTokenCount } from "@/lib/token-utils";
import { useDepsStore } from "@/store/deps-store";
import { useRepoStore } from "@/store/repo-store";
import { useSelectionStore } from "@/store/selection-store";
import { toast } from "@/store/toast-store";

export type DependencyInfo =
    | { state: "scanning" }
    | { state: "failed" }
    | {
          state: "ready";
          /** null when this file's imports aren't read: `problem` says why. */
          imports: string[] | null;
          /** Its imports and theirs. */
          deepImports: string[];
          usedBy: string[];
          /** Imports of things not in the project, e.g. "react". */
          outside: string[];
          /** Why the imports aren't known: the file's language isn't read, or reading failed. */
          problem: { unsupported: boolean; message: string } | null;
      };

export const FAILED_MESSAGE = "Couldn't find imports. Reload the page to try again.";

/** What is known about the imports of `path` and the files importing it. */
export function useDependencyInfo(path: string): DependencyInfo {
    const status = useDepsStore((s) => s.status);
    const deps = useDepsStore((s) => s.deps);
    const usedBy = useDepsStore((s) => s.importedBy[path]);

    if (status === "failed") return { state: "failed" };
    if (status !== "ready") return { state: "scanning" };

    const entry = deps[path];
    const ready = { state: "ready" as const, usedBy: usedBy ?? [], deepImports: [], outside: [] };
    if (!entry) {
        // a file added a moment ago is read after a short pause
        if (depLanguage(path)) return { state: "scanning" };
        const extension = getExtension(path);
        return {
            ...ready,
            imports: null,
            problem: {
                unsupported: true,
                message: `Imports aren't read in ${extension ? `.${extension}` : "these"} files.`
            }
        };
    }
    if ("error" in entry)
        return { ...ready, imports: null, problem: { unsupported: false, message: entry.error } };

    const importsOf = (p: string) => {
        const e = deps[p];
        return e && !("error" in e) ? e.imports : [];
    };
    return {
        ...ready,
        imports: entry.imports,
        deepImports: collectDeps(importsOf, path, 2),
        outside: entry.outside,
        problem: null
    };
}

/** Selects `paths`, saying how many were added and offering to undo it. */
export function addToPrompt(paths: string[], what: string) {
    const { selected, selectMany } = useSelectionStore.getState();
    const added = paths.filter((p) => !selected.has(p));
    if (added.length === 0) {
        toast({ key: "deps", title: `${what} are already in the prompt` });
        return;
    }

    selectMany(added);
    const { tokenMap } = useRepoStore.getState();
    const tokens = added.reduce((sum, p) => sum + (tokenMap[p] ?? 0), 0);
    toast({
        key: "deps",
        title: `Added ${added.length} file${added.length === 1 ? "" : "s"} to the prompt`,
        description: `${what} · +${formatTokenCount(tokens)} tokens`,
        actions: [
            {
                label: "Undo",
                onClick: () => useSelectionStore.getState().deselectMany(added)
            }
        ]
    });
}
