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
import { resetEditor } from "@/store/editor-store";
import { filterGitignore } from "./gitignore-filter";
import { getInitialSelection } from "./initial-selection";
import { preFilterFiles, FileEntry, withCommonRoot } from "./pre-filter";
import { walkDirectoryHandle } from "./read-directory-handle";
import { readDroppedEntries } from "./read-drop";
import { readFiles } from "./read-files";
import { ImportError, readGitHubRepo } from "./read-github";
import { readZipFile } from "./read-zip";
import { perfEnd, perfReset, perfStart } from "./perf";
import { getSampleProject } from "./sample-project";
import { countTokensBatch, createTokenCounter } from "./token-count";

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

/**
 * Replace the workspace with already-filtered `files` and select `selected`. Token counts
 * already in `counted` are reused; the rest are counted here.
 */
export async function applyRepo(
    files: RepoFile[],
    selected: string[],
    onProgress?: OnProgress,
    signal?: AbortSignal,
    counted: Record<string, number> = {}
) {
    const missing = files.filter((file) => counted[file.path] === undefined);
    perfStart("count-rest");
    const counts = await countTokensBatch(
        missing.map((file) => file.content),
        onProgress
    );
    perfEnd("count-rest");
    signal?.throwIfAborted();

    const tokenMap: Record<string, number> = {};
    for (const file of files) tokenMap[file.path] = counted[file.path];
    missing.forEach((file, index) => (tokenMap[file.path] = counts[index]));

    perfStart("store");
    useRepoStore.getState().setRepo(files, tokenMap);
    perfEnd("store");
    // ended by RepoTree once the new tree has painted
    perfStart("render");
    useSelectionStore.getState().setInitialSelection(selected);
    // tabs and edits belong to the project being replaced
    resetEditor();
    useViewerStore.setState({ activePath: selected[0] ?? null });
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
    perfReset();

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

/** Readers call `onFile` with each file they keep, so its tokens are counted while reading goes on. */
type Reader = (
    onProgress: OnProgress,
    signal: AbortSignal,
    onFile: (file: RepoFile) => void
) => Promise<ReadResult>;

function load(
    read: Reader,
    phase: "reading" | "downloading" = "reading",
    failureMessage = "Couldn't read those files. If it's a ZIP, check that the archive isn't corrupted."
) {
    return run(async (signal) => {
        const counter = createTokenCounter(signal);

        perfStart("read");
        const { files, total, warning, gitignoreApplied } = await read(
            progressReporter(phase),
            signal,
            (file) => counter.add(file.path, file.content)
        );
        perfEnd("read");

        perfStart("filter");
        const finalFiles = gitignoreApplied ? files : filterGitignore(files);

        if (finalFiles.length === 0) {
            throw new ImportError(
                "No readable source files found. Binaries, dependencies, build output, lockfiles, secrets such as .env and files over 200 KB are skipped."
            );
        }

        const selected = getInitialSelection(finalFiles);
        perfEnd("filter");

        perfStart("count");
        const counted = await counter.finish(progressReporter("counting"));
        perfEnd("count");
        await applyRepo(finalFiles, selected, progressReporter("counting"), signal, counted);

        return {
            loaded: finalFiles.length,
            skipped: Math.max(total - finalFiles.length, 0),
            preselected: selected.length,
            warning
        };
    }, failureMessage);
}

async function readEntries(
    entries: FileEntry[],
    onProgress: OnProgress,
    signal: AbortSignal,
    onFile: (file: RepoFile) => void
) {
    const rooted = withCommonRoot(entries, LOOSE_FILES_ROOT);
    return {
        files: await readFiles(preFilterFiles(rooted), onProgress, signal, onFile),
        total: entries.length,
        gitignoreApplied: true
    };
}

export function loadEntries(entries: FileEntry[]) {
    return load((onProgress, signal, onFile) => readEntries(entries, onProgress, signal, onFile));
}

/** Dropped folders are walked first: they don't come with a file list like a picked folder. */
export function loadDropped(entries: FileSystemEntry[]) {
    return load(
        async (onProgress, signal, onFile) => {
            perfStart("list");
            const listed = await readDroppedEntries(entries);
            perfEnd("list");
            return readEntries(listed, onProgress, signal, onFile);
        },
        "reading",
        "Couldn't read the dropped folder. Try the Folder button instead."
    );
}

/** A folder chosen with showDirectoryPicker: walked here, skipping ignored folders unopened. */
export function loadDirectoryHandle(handle: FileSystemDirectoryHandle) {
    return load(
        async (onProgress, signal, onFile) => {
            perfStart("list");
            const listed = await walkDirectoryHandle(handle, signal);
            perfEnd("list");
            return readEntries(listed, onProgress, signal, onFile);
        },
        "reading",
        "Couldn't read that folder. Try dropping it onto the page instead."
    );
}

export function loadZip(file: File) {
    return load((onProgress, signal, onFile) => readZipFile(file, onProgress, signal, onFile));
}

export function loadGitHub(url: string) {
    return load(
        (onProgress, signal, onFile) => readGitHubRepo(url, onProgress, signal, onFile),
        "downloading"
    );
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
