import { create } from "zustand";
import type { LineRange } from "@/lib/viewer-formatters";

type SelectionState = {
    selected: Set<string>;
    /** Files of which only some lines go into the prompt; others go in whole. */
    ranges: Record<string, LineRange>;

    toggle: (path: string) => void;
    deselect: (path: string) => void;

    selectMany: (paths: string[]) => void;
    deselectMany: (paths: string[]) => void;
    toggleMany: (paths: string[]) => void;

    setInitialSelection: (paths: string[]) => void;

    /** Puts only lines `range` of a file into the prompt, selecting it if needed. */
    setRange: (path: string, range: LineRange) => void;
    /** Puts the whole file into the prompt again. */
    clearRange: (path: string) => void;
    setRanges: (ranges: Record<string, LineRange>) => void;
};

/** Ranges of files that are still selected: a file taken out of the prompt loses its range. */
function keepRanges(ranges: Record<string, LineRange>, selected: Set<string>) {
    const paths = Object.keys(ranges);
    if (paths.every((path) => selected.has(path))) return ranges;
    return Object.fromEntries(paths.filter((p) => selected.has(p)).map((p) => [p, ranges[p]]));
}

export const useSelectionStore = create<SelectionState>((rawSet, get) => ({
    selected: new Set(),
    ranges: {},

    toggle: (path) => {
        const next = new Set(get().selected);

        if (next.has(path)) next.delete(path);
        else next.add(path);

        set({ selected: next });
    },

    deselect: (path) => {
        const next = new Set(get().selected);
        next.delete(path);
        set({ selected: next });
    },

    selectMany: (paths) => {
        const next = new Set(get().selected);
        paths.forEach((p) => next.add(p));
        set({ selected: next });
    },

    deselectMany: (paths) => {
        const next = new Set(get().selected);
        paths.forEach((p) => next.delete(p));
        set({ selected: next });
    },

    toggleMany: (paths) => {
        const next = new Set(get().selected);

        const allSelected = paths.every((p) => next.has(p));

        if (allSelected) {
            paths.forEach((p) => next.delete(p));
        } else {
            paths.forEach((p) => next.add(p));
        }

        set({ selected: next });
    },

    setInitialSelection: (paths) => {
        rawSet({ selected: new Set(paths), ranges: {} });
    },

    setRange: (path, range) => {
        const { selected, ranges } = get();
        rawSet({
            selected: selected.has(path) ? selected : new Set(selected).add(path),
            ranges: { ...ranges, [path]: range }
        });
    },

    clearRange: (path) => {
        const ranges = { ...get().ranges };
        delete ranges[path];
        rawSet({ ranges });
    },

    setRanges: (ranges) => rawSet({ ranges: keepRanges(ranges, get().selected) })
}));

/** Every change to the selection drops the ranges of files it took out. */
function set(state: { selected: Set<string> }) {
    useSelectionStore.setState({
        selected: state.selected,
        ranges: keepRanges(useSelectionStore.getState().ranges, state.selected)
    });
}
