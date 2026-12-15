import { SHOW_SHORTCUTS_EVENT, TOGGLE_EXPLORER_EVENT } from "@/components/layout/AppHeader";
import { revealInTree } from "@/components/repo/RepoTree";
import { askNewFile, askRename } from "@/components/repo/FileNameDialog";
import { openSearch } from "@/components/repo/SearchPanel";
import { deleteFile } from "@/store/file-actions";
import { isMarkdown, parseTabId } from "@/lib/tabs";
import type { ViewerFormat } from "@/lib/viewer-formatters";
import {
    closeActiveTab,
    closeAllTabs,
    compareWith,
    openChanges,
    openMarkdownPreview,
    reopenClosedTab,
    showRecentTab,
    showPrompt,
    splitRight,
    useEditorStore
} from "@/store/editor-store";
import { usePromptStore } from "@/store/prompt-store";
import {
    MAX_FONT_SIZE,
    MIN_FONT_SIZE,
    toggleFollowActiveFile,
    toggleMinimap,
    toggleWordWrap,
    toggleZen,
    useUiStore
} from "@/store/ui-store";
import { pickForCompare } from "./CompareMenuItems";
import { activeCodeEditor, focusEditorGroup } from "./EditorGroup";
import { COPY_PROMPT_EVENT } from "./useExport";

/** An action for the command palette, with the key that also runs it, if any. */
export type Command = {
    id: string;
    title: string;
    keys?: string;
    /** Whether it can run now; commands that can't are left out of the palette. */
    available?: () => boolean;
    run: () => void;
};

const hasFile = () => useEditorStore.getState().activeTab !== null;
const hasTwoGroups = () => useEditorStore.getState().groups.length > 1;

/** Runs a built-in editor action, such as Go to Symbol, in the editor the user is working in. */
export function runEditorAction(id: string) {
    const editor = activeCodeEditor();
    if (!editor) return;
    editor.focus();
    editor.trigger("codepiler", id, null);
}

const FORMATS: [ViewerFormat, string][] = [
    ["text", "Text"],
    ["markdown", "Markdown"],
    ["xml", "XML"],
    ["json", "JSON"]
];

export function getCommands(mod: string): Command[] {
    const { activeFile, compareCandidate, originals } = useEditorStore.getState();
    const commands: Command[] = [
        {
            id: "copy-prompt",
            title: "Copy prompt",
            keys: `${mod}+Enter`,
            run: () => window.dispatchEvent(new Event(COPY_PROMPT_EVENT))
        },
        { id: "show-prompt", title: "Show the Prompt tab", run: () => showPrompt() },
        {
            id: "search",
            title: "Search in all files",
            keys: `${mod}+Shift+F`,
            run: () => openSearch()
        },
        {
            id: "go-to-symbol",
            title: "Go to symbol in file",
            keys: `${mod}+Shift+O`,
            available: hasFile,
            run: () => runEditorAction("editor.action.quickOutline")
        },
        {
            id: "split",
            title: "Open file to the side",
            keys: `${mod}+\\`,
            available: hasFile,
            run: () => splitRight()
        },
        {
            id: "markdown-preview",
            title: "Open Markdown preview to the side",
            keys: `${mod}+Shift+V`,
            available: () => {
                const { activeTab } = useEditorStore.getState();
                return (
                    activeTab !== null &&
                    parseTabId(activeTab).kind === "file" &&
                    isMarkdown(activeTab)
                );
            },
            run: () => openMarkdownPreview()
        },
        {
            id: "focus-left",
            title: "Go to the left editor group",
            keys: "Alt+1",
            available: hasTwoGroups,
            run: () => focusEditorGroup(0)
        },
        {
            id: "focus-right",
            title: "Go to the right editor group",
            keys: "Alt+2",
            available: hasTwoGroups,
            run: () => focusEditorGroup(1)
        },
        {
            id: "close-tab",
            title: "Close tab",
            keys: "Alt+W",
            available: hasFile,
            run: closeActiveTab
        },
        { id: "close-all", title: "Close all tabs", run: () => closeAllTabs() },
        {
            id: "recent-tab",
            title: "Go to the last used tab",
            keys: "Alt+Shift+PgUp",
            run: () => showRecentTab(1)
        },
        {
            id: "reopen-tab",
            title: "Reopen closed tab",
            keys: "Alt+Shift+T",
            run: () => void reopenClosedTab()
        },
        {
            id: "reveal",
            title: "Show open file in file tree",
            available: hasFile,
            run: () => {
                const path = useEditorStore.getState().activeFile;
                if (path) revealInTree(path);
            }
        },
        { id: "new-file", title: "New file…", run: () => askNewFile() },
        {
            id: "rename-file",
            title: "Rename the open file…",
            available: () => activeFile !== null,
            run: () => activeFile && askRename(activeFile)
        },
        {
            id: "delete-file",
            title: "Delete the open file",
            available: () => activeFile !== null,
            run: () => activeFile && deleteFile(activeFile)
        },
        {
            id: "show-changes",
            title: "Show changes in the open file",
            available: () => activeFile !== null && activeFile in originals,
            run: () => activeFile && openChanges(activeFile)
        },
        {
            id: "select-for-compare",
            title: "Select the open file for compare",
            available: hasFile,
            run: () => activeFile && pickForCompare(activeFile)
        },
        {
            id: "compare-with",
            title: `Compare the open file with ${compareCandidate?.split("/").pop() ?? "…"}`,
            available: () => !!compareCandidate && !!activeFile && compareCandidate !== activeFile,
            run: () => activeFile && compareWith(activeFile)
        },
        {
            id: "follow",
            title: "Follow the open file in the file tree: on or off",
            run: toggleFollowActiveFile
        },
        {
            id: "toggle-explorer",
            title: "Show or hide the file panel",
            keys: `${mod}+B`,
            run: () => window.dispatchEvent(new Event(TOGGLE_EXPLORER_EVENT))
        },
        { id: "wrap", title: "Word wrap: on or off", keys: "Alt+Z", run: toggleWordWrap },
        { id: "zen", title: "Zen mode: on or off", keys: "Alt+Shift+Z", run: toggleZen },
        { id: "minimap", title: "Minimap: on or off", run: toggleMinimap },
        {
            id: "tree",
            title: "Project tree in the prompt: on or off",
            run: () => usePromptStore.setState((s) => ({ includeTree: !s.includeTree }))
        },
        ...FORMATS.map(
            ([format, label]): Command => ({
                id: `format-${format}`,
                title: `Prompt format: ${label}`,
                available: () => usePromptStore.getState().format !== format,
                run: () => usePromptStore.setState({ format })
            })
        ),
        {
            id: "font-bigger",
            title: "Editor font: larger",
            run: () =>
                useUiStore.setState((s) => ({ fontSize: Math.min(s.fontSize + 1, MAX_FONT_SIZE) }))
        },
        {
            id: "font-smaller",
            title: "Editor font: smaller",
            run: () =>
                useUiStore.setState((s) => ({ fontSize: Math.max(s.fontSize - 1, MIN_FONT_SIZE) }))
        },
        {
            id: "shortcuts",
            title: "Keyboard shortcuts",
            keys: "?",
            run: () => window.dispatchEvent(new Event(SHOW_SHORTCUTS_EVENT))
        }
    ];
    return commands.filter((command) => command.available?.() ?? true);
}
