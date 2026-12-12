import { RepoFile } from "@/types/repo";

/**
 * How the project differs from the import. `originals` holds the imported text of edited
 * files, `created` the files added since, and `deleted` the imported text of files removed
 * since. A rename is a delete and an add.
 */
export type Changes = {
    originals: Record<string, string>;
    created: ReadonlySet<string>;
    deleted: Record<string, string>;
};

export const NO_CHANGES: Changes = { originals: {}, created: new Set(), deleted: {} };

/** Records that `path`, now holding `content`, is removed from the project. */
export function trackRemove(changes: Changes, path: string, content: string): Changes {
    if (changes.created.has(path)) {
        const created = new Set(changes.created);
        created.delete(path);
        return { ...changes, created };
    }
    const { [path]: original = content, ...originals } = changes.originals;
    return { ...changes, originals, deleted: { ...changes.deleted, [path]: original } };
}

/** Records that `path` is added holding `content`: a new file, or a removed one back again. */
export function trackAdd(changes: Changes, path: string, content: string): Changes {
    if (!(path in changes.deleted)) {
        return { ...changes, created: new Set(changes.created).add(path) };
    }
    const { [path]: original, ...deleted } = changes.deleted;
    const originals = { ...changes.originals };
    if (content !== original) originals[path] = original;
    return { ...changes, originals, deleted };
}

export type FileChange =
    | { type: "add"; path: string; after: string }
    | { type: "delete"; path: string; before: string }
    | { type: "modify"; path: string; before: string; after: string };

/** Every change since the import, by path. */
export function listChanges(files: RepoFile[], changes: Changes): FileChange[] {
    const list: FileChange[] = [];
    for (const file of files) {
        if (changes.created.has(file.path)) {
            list.push({ type: "add", path: file.path, after: file.content });
        } else if (file.path in changes.originals) {
            const before = changes.originals[file.path];
            list.push({ type: "modify", path: file.path, before, after: file.content });
        }
    }
    for (const [path, before] of Object.entries(changes.deleted)) {
        list.push({ type: "delete", path, before });
    }
    return list.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}
