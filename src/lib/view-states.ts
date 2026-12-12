// Cursor, selection and scroll position of each file, as Monaco's saveViewState() gives them,
// so they can be kept with the workspace and put back after a reload.

const states = new Map<string, unknown>();
/** View states loaded from storage, each applied once when its file is next shown. */
const restored = new Map<string, unknown>();
const listeners = new Set<() => void>();

export function rememberViewState(path: string, state: unknown) {
    if (!state) return;
    states.set(path, state);
    listeners.forEach((listener) => listener());
}

/** The latest view state of each file that has been shown, by path. */
export function getViewStates(): ReadonlyMap<string, unknown> {
    return states;
}

export function setRestoredViewStates(saved: Record<string, unknown>) {
    restored.clear();
    for (const [path, state] of Object.entries(saved)) {
        restored.set(path, state);
        states.set(path, state);
    }
}

/** A restored view state for `path`, once: later visits use Monaco's own memory. */
export function takeRestoredViewState(path: string): unknown {
    const state = restored.get(path);
    restored.delete(path);
    return state;
}

export function onViewStateChange(listener: () => void) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

/** Forgets every file's position, for a newly opened project. */
export function clearViewStates() {
    states.clear();
    restored.clear();
}
