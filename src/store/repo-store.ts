import { create } from "zustand";
import { RepoFile, RepoNode } from "@/types/repo";
import { buildRepoTree } from "@/lib/build-tree";

export type LoadProgress = {
    phase: "reading" | "downloading" | "counting";
    done: number;
    total: number;
};

/** Progress reporter passed to the readers: files done so far out of the total. */
export type OnProgress = (done: number, total: number) => void;

export type LoadSummary = {
    loaded: number;
    skipped: number;
    preselected: number;
};

type RepoState = {
    files: RepoFile[];
    tree: RepoNode[];
    repoName: string | null;
    tokenMap: Record<string, number>;

    loading: boolean;
    error: string | null;
    summary: LoadSummary | null;
    progress: LoadProgress | null;

    setRepo: (files: RepoFile[], tokenMap: Record<string, number>) => void;
    setLoadState: (
        state: Partial<Pick<RepoState, "loading" | "error" | "summary" | "progress">>
    ) => void;
};

export const useRepoStore = create<RepoState>((set) => ({
    files: [],
    tree: [],
    repoName: null,
    tokenMap: {},

    loading: false,
    error: null,
    summary: null,
    progress: null,

    setRepo: (files, tokenMap) => {
        set({
            files,
            tree: buildRepoTree(files.map((f) => f.path)),
            repoName: files[0]?.path.split("/")[0] ?? null,
            tokenMap
        });
    },

    setLoadState: (state) => set(state)
}));
