import { create } from "zustand";
import { persist } from "zustand/middleware";

/** Workspace interface state kept in this browser between visits. */
type UiState = {
    /** Set after the first copy or download; the steps bar is only shown before that. */
    hasExportedOnce: boolean;
    /** The tab shown on phones, where files and prompt don't fit side by side. */
    mobileTab: "files" | "prompt";
    /** Font size of the prompt viewer. */
    fontSize: number;
};

export const useUiStore = create<UiState>()(
    persist((): UiState => ({ hasExportedOnce: false, mobileTab: "prompt", fontSize: 13 }), {
        name: "codepiler_ui"
    })
);
