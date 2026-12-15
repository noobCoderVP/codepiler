import { create } from "zustand";
import { persist } from "zustand/middleware";
import { FieldChecks, isBoolean, isIntegerIn, isOneOf, validFields } from "@/lib/saved-fields";

/** The smallest and largest editor font size the A- and A+ buttons step between. */
export const MIN_FONT_SIZE = 11;
export const MAX_FONT_SIZE = 24;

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

const uiChecks: FieldChecks<UiState> = {
    hasExportedOnce: isBoolean,
    mobileTab: isOneOf("files", "prompt"),
    fontSize: isIntegerIn(MIN_FONT_SIZE, MAX_FONT_SIZE),
    wordWrap: isBoolean,
    minimap: isBoolean,
    followActiveFile: isBoolean,
    lineNumbers: isOneOf("on", "relative", "off"),
    whitespace: isOneOf("selection", "all", "none"),
    tabSize: isOneOf("auto", 2, 4, 8)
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
        {
            name: "codepiler_ui",
            // Raise the version when a field is renamed or changes type, and convert the
            // older shape in `migrate`: without that, zustand discards what was saved.
            version: 1,
            // version 0 had today's fields; values no longer valid are dropped in `merge`
            migrate: (saved) => saved as UiState,
            merge: (saved, current) => ({ ...current, ...validFields(saved, uiChecks) })
        }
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
