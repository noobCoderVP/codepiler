import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

function isMac() {
    const platform =
        (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData
            ?.platform ?? navigator.platform;
    return /mac|iphone|ipad/i.test(platform);
}

/**
 * "⌘" on Apple devices and "Ctrl" elsewhere, for labelling shortcuts that use "mod".
 * Server rendering and the first client render say "Ctrl", so the two always match.
 */
export function useModKey() {
    return useSyncExternalStore(
        subscribe,
        () => (isMac() ? "⌘" : "Ctrl"),
        () => "Ctrl"
    );
}
