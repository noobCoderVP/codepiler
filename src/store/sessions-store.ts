import { create } from "zustand";
import { RepoFile } from "@/types/repo";

// Sessions hold whole file contents, so they live in IndexedDB: localStorage is capped at
// about 5 MB, which a single medium-sized project can fill.
const DB_NAME = "codepiler";
const STORE = "sessions";
/** Where sessions were kept before IndexedDB; moved over on first load. */
const LEGACY_STORAGE_KEY = "codepiler_sessions";

export type SavedSession = {
    id: string;
    name: string;
    repoName: string;
    timestamp: number;
    files: RepoFile[];
    selected: string[];
    totalTokens: number;
};

type SessionsState = {
    sessions: SavedSession[];
    loadFromStorage: () => Promise<void>;
    /** Resolves to false when browser storage is full or unavailable. */
    saveSession: (session: Omit<SavedSession, "id">) => Promise<boolean>;
    deleteSession: (id: string) => Promise<void>;
};

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb() {
    dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
    // a failed open (e.g. storage blocked) is retried next time
    dbPromise.catch(() => (dbPromise = null));
    return dbPromise;
}

async function transact<T>(
    mode: IDBTransactionMode,
    action: (store: IDBObjectStore) => IDBRequest<T> | void
): Promise<T | undefined> {
    const db = await openDb();

    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const request = action(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(request?.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
    });
}

async function migrateLegacySessions() {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return;

    try {
        const legacy = JSON.parse(raw) as SavedSession[];
        await transact("readwrite", (store) => legacy.forEach((session) => store.put(session)));
    } catch {
        // unreadable data is dropped rather than retried on every load
    }
    localStorage.removeItem(LEGACY_STORAGE_KEY);
}

export const useSessionsStore = create<SessionsState>((set, get) => ({
    sessions: [],

    loadFromStorage: async () => {
        try {
            await migrateLegacySessions();
            const sessions = (await transact<SavedSession[]>("readonly", (s) => s.getAll())) ?? [];
            set({ sessions: sessions.sort((a, b) => b.timestamp - a.timestamp) });
        } catch {
            set({ sessions: [] });
        }
    },

    saveSession: async (session) => {
        const newSession: SavedSession = {
            ...session,
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
        };

        try {
            await transact("readwrite", (store) => store.put(newSession));
        } catch {
            return false;
        }

        set({ sessions: [newSession, ...get().sessions] });
        return true;
    },

    deleteSession: async (id) => {
        try {
            await transact("readwrite", (store) => store.delete(id));
        } catch {
            // keep it in the list if it couldn't be removed from storage
            return;
        }
        set({ sessions: get().sessions.filter((s) => s.id !== id) });
    }
}));
