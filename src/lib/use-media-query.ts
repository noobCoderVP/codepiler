import { useCallback, useSyncExternalStore } from "react";

/** Phones: the workspace switches from side-by-side panels to tabs below this width. */
export const NARROW = "(max-width: 767px)";

/** Whether `query` matches. Always false during server rendering. */
export function useMediaQuery(query: string) {
    const subscribe = useCallback(
        (onChange: () => void) => {
            const list = window.matchMedia(query);
            list.addEventListener("change", onChange);
            return () => list.removeEventListener("change", onChange);
        },
        [query]
    );

    return useSyncExternalStore(
        subscribe,
        () => window.matchMedia(query).matches,
        () => false
    );
}
