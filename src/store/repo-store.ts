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

/** What a reader returns: the readable files, how many files there were, and any problem to show. */
export type ReadResult = {
    files: RepoFile[];
    total: number;
    warning?: string;
    /** The reader already dropped .gitignore'd files, so the loader needn't check again. */
    gitignoreApplied?: boolean;
};

export type LoadSummary = {
    loaded: number;
    skipped: number;
    preselected: number;
    /** Something the user should know about the import, e.g. files that couldn't be downloaded. */
    warning?: string;
};

type RepoState = {
    files: RepoFile[];
    tree: RepoNode[];
    repoName: string | null;
    tokenMap: Record<string, number>;
    /** Goes up each time a project is opened, so a new project can be told from an edit. */
    importId: number;

    loading: boolean;
    error: string | null;
    summary: LoadSummary | null;
    progress: LoadProgress | null;

    setRepo: (files: RepoFile[], tokenMap: Record<string, number>) => void;
    /** Replaces one file's content, e.g. after an edit; the tree stays as it is. */
    updateFile: (path: string, content: string) => void;
    setFileTokens: (path: string, tokens: number) => void;
    /** Adds files made or dropped in after the import; their tokens come later. */
    addFiles: (files: RepoFile[]) => void;
    removeFile: (path: string) => void;
    renameFile: (from: string, to: string) => void;
    setLoadState: (
        state: Partial<Pick<RepoState, "loading" | "error" | "summary" | "progress">>
    ) => void;
};

export const useRepoStore = create<RepoState>((set) => ({
    files: [],
    tree: [],
    repoName: null,
    tokenMap: {},
    importId: 0,

    loading: false,
    error: null,
    summary: null,
    progress: null,

    setRepo: (files, tokenMap) => {
        set((state) => ({
            importId: state.importId + 1,
            files,
            tree: buildRepoTree(files.map((f) => f.path)),
            repoName: files[0]?.path.split("/")[0] ?? null,
            tokenMap
        }));
    },

    updateFile: (path, content) => {
        const size = new TextEncoder().encode(content).length;
        set((state) => ({
            files: state.files.map((file) =>
                file.path === path ? { ...file, content, size } : file
            )
        }));
    },

    setFileTokens: (path, tokens) =>
        set((state) => ({ tokenMap: { ...state.tokenMap, [path]: tokens } })),

    addFiles: (added) =>
        set((state) => {
            const files = [...state.files, ...added];
            return { files, tree: buildRepoTree(files.map((f) => f.path)) };
        }),

    removeFile: (path) =>
        set((state) => {
            const files = state.files.filter((file) => file.path !== path);
            const tokenMap = { ...state.tokenMap };
            delete tokenMap[path];
            return { files, tokenMap, tree: buildRepoTree(files.map((f) => f.path)) };
        }),

    renameFile: (from, to) =>
        set((state) => {
            // in place, so the file keeps its place in the prompt
            const files = state.files.map((file) =>
                file.path === from ? { ...file, path: to } : file
            );
            const { [from]: tokens, ...tokenMap } = state.tokenMap;
            if (tokens !== undefined) tokenMap[to] = tokens;
            return { files, tokenMap, tree: buildRepoTree(files.map((f) => f.path)) };
        }),

    setLoadState: (state) => set(state)
}));
