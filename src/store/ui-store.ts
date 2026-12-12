import { create } from "zustand";
import { persist } from "zustand/middleware";

/** Workspace interface state kept in this browser between visits. */
type UiState = {
    /** Set after the first copy or download; the steps bar is only shown before that. */
    hasExportedOnce: boolean;
    /** The tab shown on phones, where files and prompt don't fit side by side. */
    mobileTab: "files" | "prompt";
    /** Font size of the editors. */
    fontSize: number;
    /** Whether long lines wrap in the editors. */
    wordWrap: boolean;
    /** Whether the file editor shows a minimap beside the code. */
    minimap: boolean;
    /** Whether the file tree scrolls to each file as it is opened. */
    followActiveFile: boolean;
    /** How file editors number lines. */
    lineNumbers: "on" | "relative" | "off";
    /** Where file editors draw spaces and tabs as dots and arrows. */
    whitespace: "selection" | "all" | "none";
    /** The width of an indent in files, or "auto" to take it from each file. */
    tabSize: "auto" | 2 | 4 | 8;
};

export const useUiStore = create<UiState>()(
    persist(
        (): UiState => ({
            hasExportedOnce: false,
            mobileTab: "prompt",
            fontSize: 13,
            wordWrap: true,
            minimap: true,
            followActiveFile: false,
            lineNumbers: "on",
            whitespace: "selection",
            tabSize: "auto"
        }),
        { name: "codepiler_ui" }
    )
);

export const toggleWordWrap = () => useUiStore.setState((s) => ({ wordWrap: !s.wordWrap }));
export const toggleMinimap = () => useUiStore.setState((s) => ({ minimap: !s.minimap }));
export const toggleFollowActiveFile = () =>
    useUiStore.setState((s) => ({ followActiveFile: !s.followActiveFile }));

/**
 * Zen mode: only the editor, without the header, file panel and status bar. Not kept, so a
 * reload always shows the whole workspace.
 */
export const useZenStore = create<{ zen: boolean }>(() => ({ zen: false }));
export const toggleZen = () => useZenStore.setState((s) => ({ zen: !s.zen }));
