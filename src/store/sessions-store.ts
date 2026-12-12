import { create } from "zustand";
import { RepoFile } from "@/types/repo";
import type { LineRange, ViewerFormat } from "@/lib/viewer-formatters";

// Sessions hold whole file contents, so they live in IndexedDB: localStorage is capped at
// about 5 MB, which a single medium-sized project can fill. The list (SESSIONS) is kept apart
// from the file contents (CONTENTS), so showing the list doesn't load every project.
const DB_NAME = "codepiler";
const DB_VERSION = 2;
const SESSIONS = "sessions";
const CONTENTS = "contents";
/** Where sessions were kept before IndexedDB; moved over on first load. */
const LEGACY_STORAGE_KEY = "codepiler_sessions";

/** How the prompt was built when the session was saved. */
export type SessionPrompt = {
    format: ViewerFormat;
    modelName: string;
    systemPrompt: string;
    systemLabel: string | null;
    task: string;
    taskLabel: string | null;
    includeTree: boolean;
};

export type SessionSummary = {
    id: string;
    name: string;
    repoName: string;
    timestamp: number;
    selected: string[];
    totalTokens: number;
    /** Files in the session. */
    fileCount: number;
    /** Missing from sessions saved before prompt settings were kept. */
    prompt?: SessionPrompt;
    /** Files of which only some lines were in the prompt; missing from older sessions. */
    ranges?: Record<string, LineRange>;
};

export type NewSession = Omit<SessionSummary, "id" | "fileCount"> & { files: RepoFile[] };

type SessionsState = {
    sessions: SessionSummary[];
    loadFromStorage: () => Promise<void>;
    /** Resolves to false when browser storage is full or unavailable. */
    saveSession: (session: NewSession) => Promise<boolean>;
    /** The files of a saved session, or null if they can't be read. */
    loadSessionFiles: (id: string) => Promise<RepoFile[] | null>;
    deleteSession: (id: string) => Promise<void>;
};

let dbPromise: Promise<IDBDatabase> | null = null;

/** Version 1 kept each session's files inside its record; they are moved to CONTENTS. */
function splitContents(transaction: IDBTransaction) {
    const contents = transaction.db.createObjectStore(CONTENTS, { keyPath: "id" });
    const request = transaction.objectStore(SESSIONS).openCursor();

    request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;

        const { files = [], ...summary } = cursor.value as SessionSummary & { files?: RepoFile[] };
        contents.put({ id: summary.id, files });
        cursor.update({ ...summary, fileCount: files.length });
        cursor.continue();
    };
}

function openDb() {
    dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = (event) => {
            if (event.oldVersion < 1) {
                request.result.createObjectStore(SESSIONS, { keyPath: "id" });
                request.result.createObjectStore(CONTENTS, { keyPath: "id" });
            } else if (event.oldVersion < 2) {
                splitContents(request.transaction!);
            }
        };
        request.onsuccess = () => {
            const db = request.result;
            // another tab upgrading the database: step aside, and reopen on next use
            db.onversionchange = () => {
                db.close();
                dbPromise = null;
            };
            resolve(db);
        };
        request.onerror = () => reject(request.error);
    });
    // a failed open (e.g. storage blocked) is retried next time
    dbPromise.catch(() => (dbPromise = null));
    return dbPromise;
}

async function transact<T>(
    mode: IDBTransactionMode,
    action: (tx: IDBTransaction) => IDBRequest<T> | void
): Promise<T | undefined> {
    const db = await openDb();

    return new Promise((resolve, reject) => {
        const tx = db.transaction([SESSIONS, CONTENTS], mode);
        const request = action(tx);
        tx.oncomplete = () => resolve(request?.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
    });
}

function putSession(
    tx: IDBTransaction,
    { files, ...summary }: SessionSummary & { files: RepoFile[] }
) {
    tx.objectStore(SESSIONS).put({ ...summary, fileCount: files.length });
    tx.objectStore(CONTENTS).put({ id: summary.id, files });
}

async function migrateLegacySessions() {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return;

    let legacy: (SessionSummary & { files: RepoFile[] })[];
    try {
        legacy = JSON.parse(raw);
    } catch {
        // unreadable data is dropped rather than retried on every load
        localStorage.removeItem(LEGACY_STORAGE_KEY);
        return;
    }

    // If IndexedDB is unavailable this throws, and the sessions stay in localStorage for next time.
    await transact("readwrite", (tx) => legacy.forEach((session) => putSession(tx, session)));
    localStorage.removeItem(LEGACY_STORAGE_KEY);
}

export const useSessionsStore = create<SessionsState>((set, get) => ({
    sessions: [],

    loadFromStorage: async () => {
        try {
            await migrateLegacySessions();
        } catch {
            // keep going: sessions already in IndexedDB can still be listed
        }
        try {
            const sessions =
                (await transact<SessionSummary[]>("readonly", (tx) =>
                    tx.objectStore(SESSIONS).getAll()
                )) ?? [];
            set({ sessions: sessions.sort((a, b) => b.timestamp - a.timestamp) });
        } catch {
            set({ sessions: [] });
        }
    },

    saveSession: async ({ files, ...rest }) => {
        const summary: SessionSummary = {
            ...rest,
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            fileCount: files.length
        };

        try {
            await transact("readwrite", (tx) => putSession(tx, { ...summary, files }));
        } catch {
            return false;
        }

        set({ sessions: [summary, ...get().sessions] });
        return true;
    },

    loadSessionFiles: async (id) => {
        try {
            const record = await transact<{ files: RepoFile[] } | undefined>("readonly", (tx) =>
                tx.objectStore(CONTENTS).get(id)
            );
            return record?.files ?? null;
        } catch {
            return null;
        }
    },

    deleteSession: async (id) => {
        try {
            await transact("readwrite", (tx) => {
                tx.objectStore(SESSIONS).delete(id);
                tx.objectStore(CONTENTS).delete(id);
            });
        } catch {
            // keep it in the list if it couldn't be removed from storage
            return;
        }
        set({ sessions: get().sessions.filter((s) => s.id !== id) });
    }
}));
