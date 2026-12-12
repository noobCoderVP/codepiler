import { create } from "zustand";
import type { FileDeps } from "@/lib/deps/deps-index";

type DepsState = {
    /** "scanning" only while a newly opened project is read; later changes update in place. */
    status: "idle" | "scanning" | "ready" | "failed";
    deps: Record<string, FileDeps>;
    importedBy: Record<string, string[]>;
    configErrors: string[];
};

export const useDepsStore = create<DepsState>(() => ({
    status: "idle",
    deps: {},
    importedBy: {},
    configErrors: []
}));
