import type { GroupId } from "./editor-groups";

/** A file dragged from the file tree; the data is its path. */
export const TREE_DRAG_TYPE = "application/x-codepiler-file";
/** An editor tab being dragged; the data is a JSON `TabDrag`. */
export const TAB_DRAG_TYPE = "application/x-codepiler-tab";

/** A dragged tab: a file's, or the Prompt tab (`path: null`), and the group it came from. */
export type TabDrag = { path: string | null; from: GroupId };

/** Whether a drag carries something the editor accepts. */
export const isEditorDrag = (types: readonly string[]) =>
    types.includes(TREE_DRAG_TYPE) || types.includes(TAB_DRAG_TYPE);

export function readTabDrag(data: DataTransfer): TabDrag | null {
    try {
        const value = JSON.parse(data.getData(TAB_DRAG_TYPE)) as TabDrag;
        return value && (value.from === 0 || value.from === 1) ? value : null;
    } catch {
        return null;
    }
}
