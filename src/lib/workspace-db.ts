import { RepoFile } from "@/types/repo";
import type { GroupsState } from "./editor-groups";
import type { LineRange } from "./viewer-formatters";

// The open project is kept in a database of its own, apart from saved sessions, so that
// autosaving can never touch them. The project's files are written once per import; the
// small "state" record (edits, selection, tabs) is rewritten as the user works.
const DB_NAME = "codepiler_workspace";
const DB_VERSION = 1;
const RECORDS = "records";

/** The project as it was imported: edits are kept apart, in the state record. */
export type ProjectRecord = {
    id: "project";
    files: RepoFile[];
    tokenMap: Record<string, number>;
    savedAt: number;
};

export type StateRecord = {
    id: "state";
    /** Current content of each edited file. */
    edits: Record<string, string>;
    /** Content of each file added since the import. Missing from older records. */
    created?: Record<string, string>;
    /** Imported files deleted since. Missing from older records. */
    deleted?: string[];
    selected: string[];
    /** Missing from records saved before partial files existed. */
    ranges?: Record<string, LineRange>;
    groups: GroupsState;
    /** Monaco view state (cursor, selection, scroll) by path. */
    viewStates: Record<string, unknown>;
    savedAt: number;
};

export type SavedWorkspace = { project: ProjectRecord; state: StateRecord | null };

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
    dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () =>
            request.result.createObjectStore(RECORDS, { keyPath: "id" });
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
        request.onblocked = () => reject(new Error("Workspace storage is blocked"));
    }).catch((error) => {
        // let a later call try again, e.g. after the user allowed storage
        dbPromise = null;
        throw error;
    });
    return dbPromise;
}

async function transact<T>(
    mode: IDBTransactionMode,
    action: (store: IDBObjectStore) => IDBRequest | void
): Promise<T | undefined> {
    const db = await openDb();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(RECORDS, mode);
        const request = action(tx.objectStore(RECORDS));
        tx.oncomplete = () => resolve(request?.result as T | undefined);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
    });
}

/** Replaces the stored project and its state. Resolves to false if storage is full or unavailable. */
export async function saveProject(project: ProjectRecord, state: StateRecord): Promise<boolean> {
    try {
        await transact("readwrite", (store) => {
            store.put(project);
            store.put(state);
        });
        return true;
    } catch {
        return false;
    }
}

/** Updates the state of the stored project. Resolves to false if it couldn't be written. */
export async function saveState(state: StateRecord): Promise<boolean> {
    try {
        await transact("readwrite", (store) => store.put(state));
        return true;
    } catch {
        return false;
    }
}

/** The stored project and its state, or null if there is none or it can't be read. */
export async function loadWorkspace(): Promise<SavedWorkspace | null> {
    try {
        const [project, state] = await Promise.all([
            transact<ProjectRecord>("readonly", (store) => store.get("project")),
            transact<StateRecord>("readonly", (store) => store.get("state"))
        ]);
        return project?.files?.length ? { project, state: state ?? null } : null;
    } catch {
        return null;
    }
}

export async function clearWorkspace(): Promise<void> {
    try {
        await transact("readwrite", (store) => store.clear());
    } catch {
        // nothing stored, or storage unavailable: either way nothing will be restored
    }
}

/** Tests only: forgets the open connection, e.g. after the fake database is replaced. */
export function resetWorkspaceDb() {
    dbPromise = null;
}
