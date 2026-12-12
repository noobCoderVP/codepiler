import type { GroupId } from "@/lib/editor-groups";
import { freePath, projectRoot } from "@/lib/file-names";
import { isEditorDrag } from "@/lib/drag-types";
import { decodeText, shouldIncludeRepoPath } from "@/lib/pre-filter";
import { tabFile } from "@/lib/tabs";
import { useEditorStore } from "@/store/editor-store";
import { addFiles } from "@/store/file-actions";
import { useRepoStore } from "@/store/repo-store";
import { toast } from "@/store/toast-store";

/** Whether a drag carries files from the computer, rather than a file or tab of ours. */
export const isOsFileDrag = (types: readonly string[]) =>
    types.includes("Files") && !isEditorDrag(types);

/**
 * Adds files dropped from the computer into the folder of the file open in `group`, or the
 * project's folder, under the same rules as an import: no binaries, secrets or huge files.
 */
export async function addDroppedFiles(dataTransfer: DataTransfer, group: GroupId) {
    // read now: the browser empties the drop's data once the event is over
    const dropped: File[] = [];
    let folders = 0;
    for (const item of Array.from(dataTransfer.items)) {
        if (item.kind !== "file") continue;
        if (item.webkitGetAsEntry?.()?.isDirectory) {
            folders++;
            continue;
        }
        const file = item.getAsFile();
        if (file) dropped.push(file);
    }

    const { files, importId } = useRepoStore.getState();
    const taken = new Set(files.map((file) => file.path));
    const open = tabFile(useEditorStore.getState().groups[group]?.activeTab ?? null);
    const folder = open?.includes("/")
        ? open.slice(0, open.lastIndexOf("/"))
        : projectRoot([...taken]);

    const added: { path: string; content: string }[] = [];
    const skipped: string[] = [];
    for (const file of dropped) {
        const wanted = folder ? `${folder}/${file.name}` : file.name;
        const content = shouldIncludeRepoPath(wanted, file.size)
            ? decodeText(new Uint8Array(await file.arrayBuffer()))
            : null;
        if (content === null) {
            skipped.push(file.name);
            continue;
        }
        const path = freePath(wanted, (candidate) => taken.has(candidate));
        taken.add(path);
        added.push({ path, content });
    }

    // not into a project opened while the files were read
    if (useRepoStore.getState().importId !== importId) return;
    addFiles(added, { group });

    const notes = [
        skipped.length > 0 &&
            `Skipped ${skipped.join(", ")}: binary, secret or over 200 KB, as when importing.`,
        folders > 0 && "To add a folder, import the project again with it from the file panel."
    ].filter(Boolean);
    toast({
        key: "drop-files",
        tone: added.length === 0 ? "error" : "default",
        title:
            added.length === 0
                ? "No files added"
                : `Added ${added.length} file${added.length === 1 ? "" : "s"} to the project and the prompt`,
        description: notes.join(" ") || undefined
    });
}
