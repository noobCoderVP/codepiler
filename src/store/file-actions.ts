import type { GroupId } from "@/lib/editor-groups";
import { countTokensBatch } from "@/lib/token-count";
import { trackAdd, trackRemove } from "@/lib/workspace-changes";
import { closeFileTabs, flushEdits, openFile, renameFileTabs, updateChanges } from "./editor-store";
import { useRepoStore } from "./repo-store";
import { useSelectionStore } from "./selection-store";
import { toast } from "./toast-store";

/**
 * Adding, renaming and deleting files after the import, keeping the project, its tree and
 * token counts, the prompt's selection, open tabs and the record of changes in step.
 */

const byteLength = (text: string) => new TextEncoder().encode(text).length;
const fileName = (path: string) => path.slice(path.lastIndexOf("/") + 1);

function countTokens(paths: string[]) {
    const contents = paths.map(
        (path) => useRepoStore.getState().files.find((f) => f.path === path)?.content ?? ""
    );
    void countTokensBatch(contents).then((counts) => {
        const repo = useRepoStore.getState();
        paths.forEach((path, index) => {
            // skipped if the file has changed or gone meanwhile; its own count is coming
            const file = repo.files.find((f) => f.path === path);
            if (file?.content === contents[index]) repo.setFileTokens(path, counts[index]);
        });
    });
}

/**
 * Adds files, which go into the prompt; that's what they are added for. The first opens,
 * kept open, in `group` unless `open` is false.
 */
export function addFiles(
    files: { path: string; content: string }[],
    { group, open = true }: { group?: GroupId; open?: boolean } = {}
) {
    if (files.length === 0) return;
    useRepoStore
        .getState()
        .addFiles(files.map(({ path, content }) => ({ path, content, size: byteLength(content) })));
    updateChanges((changes) =>
        files.reduce((next, file) => trackAdd(next, file.path, file.content), changes)
    );
    const paths = files.map((file) => file.path);
    useSelectionStore.getState().selectMany(paths);
    countTokens(paths);
    if (open) openFile(paths[0], { pin: true, group });
}

export function renameFile(from: string, to: string) {
    flushEdits();
    const file = useRepoStore.getState().files.find((f) => f.path === from);
    if (!file || from === to) return;

    updateChanges((changes) =>
        trackAdd(trackRemove(changes, from, file.content), to, file.content)
    );
    useRepoStore.getState().renameFile(from, to);
    // the old file's model goes once no tab shows it; undo history doesn't carry over
    renameFileTabs(from, to);
    // a count still running for the old path is dropped when it arrives
    countTokens([to]);

    const selection = useSelectionStore.getState();
    if (selection.selected.has(from)) {
        const range = selection.ranges[from];
        selection.deselect(from);
        if (range) selection.setRange(to, range);
        else selection.selectMany([to]);
    }
}

/** Deletes a file, with Undo in the message that confirms it. */
export function deleteFile(path: string) {
    flushEdits();
    const file = useRepoStore.getState().files.find((f) => f.path === path);
    if (!file) return;

    const selection = useSelectionStore.getState();
    const wasSelected = selection.selected.has(path);
    const { importId } = useRepoStore.getState();
    const range = selection.ranges[path];

    updateChanges((changes) => trackRemove(changes, path, file.content));
    useRepoStore.getState().removeFile(path);
    selection.deselect(path);
    closeFileTabs(path);

    toast({
        key: "delete-file",
        title: `Deleted ${fileName(path)}`,
        actions: [
            {
                label: "Undo",
                onClick: () => {
                    // not into another project, nor over a file made since with this name
                    const repo = useRepoStore.getState();
                    if (repo.importId !== importId || repo.files.some((f) => f.path === path))
                        return;
                    addFiles([{ path, content: file.content }], { open: false });
                    const restored = useSelectionStore.getState();
                    if (range) restored.setRange(path, range);
                    else if (!wasSelected) restored.deselect(path);
                }
            }
        ]
    });
}
