import { create } from "zustand";
import { persist } from "zustand/middleware";

/** Workspace interface state kept in this browser between visits. */
type UiState = {
    /** Set after the first copy or download; the steps bar is only shown before that. */
    hasExportedOnce: boolean;
};

export const useUiStore = create<UiState>()(
    persist((): UiState => ({ hasExportedOnce: false }), { name: "codepiler_ui" })
);
