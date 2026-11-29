import { RepoFile } from "@/types/repo";
import { LoadProgress, OnProgress, useRepoStore } from "@/store/repo-store";
import { useSelectionStore } from "@/store/selection-store";
import { useViewerStore } from "@/store/viewer-store";
import { filterGitignore } from "./gitignore-filter";
import { getInitialSelection } from "./initial-selection";
import { preFilterFiles, FileEntry } from "./pre-filter";
import { readFiles } from "./read-files";
import { ImportError, readGitHubRepo } from "./read-github";
import { readZipFile } from "./read-zip";
import { getSampleProject } from "./sample-project";
import { countTokensBatch } from "./token-count";

/**
 * Reports progress for one phase of an import. Readers report after every file, so updates
 * are batched to one per animation frame to keep re-renders from slowing the import down.
 */
function progressReporter(phase: LoadProgress["phase"]): OnProgress {
    let frame = 0;
    let latest: LoadProgress | null = null;

    return (done, total) => {
        latest = { phase, done, total };
        if (frame) return;

        frame = window.requestAnimationFrame(() => {
            frame = 0;
            // a late frame from a finished import must not show stale progress
            if (useRepoStore.getState().loading) {
                useRepoStore.getState().setLoadState({ progress: latest });
            }
        });
    };
}

/** Replace the workspace with already-filtered `files` and select `selected`. */
export async function applyRepo(files: RepoFile[], selected: string[], onProgress?: OnProgress) {
    const counts = await countTokensBatch(
        files.map((file) => file.content),
        onProgress
    );
    const tokenMap: Record<string, number> = {};
    files.forEach((file, index) => (tokenMap[file.path] = counts[index]));

    useRepoStore.getState().setRepo(files, tokenMap);
    useSelectionStore.getState().setInitialSelection(selected);
    useViewerStore.setState({ activePath: selected[0] ?? null, previewPath: null });
}

async function load(
    read: (onProgress: OnProgress) => Promise<{ files: RepoFile[]; total: number }>,
    phase: "reading" | "downloading" = "reading"
) {
    const { setLoadState } = useRepoStore.getState();
    setLoadState({ loading: true, error: null, progress: null });

    try {
        const { files, total } = await read(progressReporter(phase));
        const finalFiles = filterGitignore(files);

        if (finalFiles.length === 0) {
            setLoadState({
                loading: false,
                progress: null,
                error: "No readable source files found. Binaries, dependencies, build output, lockfiles, secrets such as .env and files over 200 KB are skipped."
            });
            return;
        }

        const selected = getInitialSelection(finalFiles);
        await applyRepo(finalFiles, selected, progressReporter("counting"));

        setLoadState({
            loading: false,
            progress: null,
            summary: {
                loaded: finalFiles.length,
                skipped: Math.max(total - finalFiles.length, 0),
                preselected: selected.length
            }
        });
    } catch (error) {
        setLoadState({
            loading: false,
            progress: null,
            error:
                error instanceof ImportError
                    ? error.message
                    : "Couldn't read those files. If it's a ZIP, check that the archive isn't corrupted."
        });
    }
}

export function loadEntries(entries: FileEntry[]) {
    return load(async (onProgress) => ({
        files: await readFiles(preFilterFiles(entries), onProgress),
        total: entries.length
    }));
}

export function loadZip(file: File) {
    return load((onProgress) => readZipFile(file, onProgress));
}

export function loadGitHub(url: string) {
    return load((onProgress) => readGitHubRepo(url, onProgress), "downloading");
}

export function loadSample() {
    return load(async () => {
        const files = getSampleProject();
        return { files, total: files.length };
    });
}
