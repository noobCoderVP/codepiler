import type * as Monaco from "monaco-editor";
import { closeActiveTab, cycleTabs, showRecentTab } from "@/store/editor-store";
import { COPY_PROMPT_EVENT } from "./useExport";

/** Dispatched on window to open the command palette. */
export const OPEN_COMMANDS_EVENT = "codepiler:open-commands";

/**
 * Workspace shortcuts the code editor would otherwise keep for itself: Ctrl/⌘+Enter
 * (insert a line below), Alt+W (match whole word, still on the find box's button),
 * Alt+PageUp/PageDown (scroll a page, on Windows and Linux) and Alt+Shift+PageUp/PageDown
 * (select a column a page at a time). Other workspace shortcuts
 * aren't editor keys, so they reach the page anyway.
 */
export function bindWorkspaceKeys(
    editor: Monaco.editor.IStandaloneCodeEditor,
    monaco: typeof Monaco
) {
    const { KeyMod, KeyCode } = monaco;
    editor.addCommand(KeyMod.CtrlCmd | KeyCode.Enter, () => {
        window.dispatchEvent(new Event(COPY_PROMPT_EVENT));
    });
    editor.addCommand(KeyMod.Alt | KeyCode.KeyW, closeActiveTab);
    editor.addCommand(KeyMod.Alt | KeyCode.PageDown, () => cycleTabs(1));
    editor.addCommand(KeyMod.Alt | KeyCode.PageUp, () => cycleTabs(-1));
    editor.addCommand(KeyMod.Alt | KeyMod.Shift | KeyCode.PageUp, () => showRecentTab(1));
    editor.addCommand(KeyMod.Alt | KeyMod.Shift | KeyCode.PageDown, () => showRecentTab(-1));
    // F1 is the editor's own command list; the workspace's has these and more
    editor.addCommand(KeyCode.F1, () => window.dispatchEvent(new Event(OPEN_COMMANDS_EVENT)));
}
