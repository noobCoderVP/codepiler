import { create } from "zustand";

/** A link opened in a new tab, or a button that runs `onClick` and closes the message. */
export type ToastAction = { label: string; href: string } | { label: string; onClick: () => void };

export type Toast = {
    id: number;
    title: string;
    description?: string;
    tone?: "default" | "error";
    /** A new toast with the same key replaces the old one instead of stacking. */
    key?: string;
    /** Shown as buttons under the message. */
    actions?: ToastAction[];
};

const MAX_TOASTS = 3;
const DURATION_MS = 6000;

let nextId = 0;

type ToastState = {
    toasts: Toast[];
    dismiss: (id: number) => void;
};

export const useToastStore = create<ToastState>((set) => ({
    toasts: [],
    dismiss: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }))
}));

/** Shows a short message in the corner; it disappears on its own after a few seconds. */
export function toast(input: Omit<Toast, "id">) {
    const id = nextId++;

    useToastStore.setState((state) => ({
        toasts: [
            ...state.toasts.filter((t) => !input.key || t.key !== input.key),
            { ...input, id }
        ].slice(-MAX_TOASTS)
    }));
    window.setTimeout(() => useToastStore.getState().dismiss(id), DURATION_MS);

    return id;
}
