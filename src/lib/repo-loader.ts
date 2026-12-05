import { RepoFile } from "@/types/repo";
import {
    LoadProgress,
    LoadSummary,
    OnProgress,
    ReadResult,
    useRepoStore
} from "@/store/repo-store";
import { useSelectionStore } from "@/store/selection-store";
import { useViewerStore } from "@/store/viewer-store";
import { filterGitignore } from "./gitignore-filter";
import { getInitialSelection } from "./initial-selection";
import { preFilterFiles, FileEntry, withCommonRoot } from "./pre-filter";
import { readDroppedEntries } from "./read-drop";
import { readFiles } from "./read-files";
import { ImportError, readGitHubRepo } from "./read-github";
import { readZipFile } from "./read-zip";
import { getSampleProject } from "./sample-project";
import { countTokensBatch } from "./token-count";

/** Folder name given to loose files, which have no project folder of their own. */
const LOOSE_FILES_ROOT = "files";

/** The running import, so it can be cancelled. */
let controller: AbortController | null = null;

/** Stops the running import; the workspace keeps what it showed before. */
export function cancelImport() {
    controller?.abort();
}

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
export async function applyRepo(
    files: RepoFile[],
    selected: string[],
    onProgress?: OnProgress,
    signal?: AbortSignal
) {
    const counts = await countTokensBatch(
        files.map((file) => file.content),
        onProgress
    );
    signal?.throwIfAborted();

    const tokenMap: Record<string, number> = {};
    files.forEach((file, index) => (tokenMap[file.path] = counts[index]));

    useRepoStore.getState().setRepo(files, tokenMap);
    useSelectionStore.getState().setInitialSelection(selected);
    useViewerStore.setState({ activePath: selected[0] ?? null, previewPath: null });
}

/**
 * Runs one import. Only one runs at a time: a second request while one is running is ignored,
 * so a slow import can't finish later and overwrite a newer one. Resolves to whether it succeeded.
 */
async function run(
    task: (signal: AbortSignal) => Promise<LoadSummary | null>,
    failureMessage: string
): Promise<boolean> {
    const { loading, setLoadState } = useRepoStore.getState();
    if (loading) return false;

    const current = new AbortController();
    controller = current;
    setLoadState({ loading: true, error: null, progress: null });

    try {
        const summary = await task(current.signal);
        setLoadState({ loading: false, progress: null, summary });
        return true;
    } catch (error) {
        setLoadState({
            loading: false,
            progress: null,
            // a cancelled import isn't an error
            error: current.signal.aborted
                ? null
                : error instanceof ImportError
                  ? error.message
                  : failureMessage
        });
        return false;
    } finally {
        if (controller === current) controller = null;
    }
}

function load(
    read: (onProgress: OnProgress, signal: AbortSignal) => Promise<ReadResult>,
    phase: "reading" | "downloading" = "reading",
    failureMessage = "Couldn't read those files. If it's a ZIP, check that the archive isn't corrupted."
) {
    return run(async (signal) => {
        const { files, total, warning } = await read(progressReporter(phase), signal);
        const finalFiles = filterGitignore(files);

        if (finalFiles.length === 0) {
            throw new ImportError(
                "No readable source files found. Binaries, dependencies, build output, lockfiles, secrets such as .env and files over 200 KB are skipped."
            );
        }

        const selected = getInitialSelection(finalFiles);
        await applyRepo(finalFiles, selected, progressReporter("counting"), signal);

        return {
            loaded: finalFiles.length,
            skipped: Math.max(total - finalFiles.length, 0),
            preselected: selected.length,
            warning
        };
    }, failureMessage);
}

async function readEntries(entries: FileEntry[], onProgress: OnProgress, signal: AbortSignal) {
    const rooted = withCommonRoot(entries, LOOSE_FILES_ROOT);
    return {
        files: await readFiles(preFilterFiles(rooted), onProgress, signal),
        total: entries.length
    };
}

export function loadEntries(entries: FileEntry[]) {
    return load((onProgress, signal) => readEntries(entries, onProgress, signal));
}

/** Dropped folders are walked first: they don't come with a file list like a picked folder. */
export function loadDropped(entries: FileSystemEntry[]) {
    return load(
        async (onProgress, signal) =>
            readEntries(await readDroppedEntries(entries), onProgress, signal),
        "reading",
        "Couldn't read the dropped folder. Try the Folder button instead."
    );
}

export function loadZip(file: File) {
    return load((onProgress, signal) => readZipFile(file, onProgress, signal));
}

export function loadGitHub(url: string) {
    return load((onProgress, signal) => readGitHubRepo(url, onProgress, signal), "downloading");
}

export function loadSample() {
    return load(async () => {
        const files = getSampleProject();
        return { files, total: files.length };
    });
}

/** Opens a saved session in place of the current project. */
export function loadSaved(files: RepoFile[], selected: string[]) {
    return run(async (signal) => {
        await applyRepo(files, selected, progressReporter("counting"), signal);
        return null;
    }, "Couldn't open that session.");
}
