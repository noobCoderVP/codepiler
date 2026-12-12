import { useEffect, useRef } from "react";

type KeyState = Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "shiftKey" | "altKey"> & {
    code?: string;
};

/**
 * Whether a key press matches a combo such as "mod+enter", "mod+shift+c", "/" or "?".
 * "mod" is Ctrl, or ⌘ on a Mac. Shift is ignored for symbol keys, because typing "?"
 * needs Shift on most keyboard layouts.
 */
export function matchesCombo(event: KeyState, combo: string) {
    const parts = combo.toLowerCase().split("+");
    const key = parts.pop() ?? "";

    // with Alt, macOS types another character (Alt+1 is "¡"), so the physical key decides
    const code = event.code ?? "";
    const letter = /^Key[A-Z]$/.test(code)
        ? code.slice(3).toLowerCase()
        : /^Digit[0-9]$/.test(code)
          ? code.slice(5)
          : null;
    if (event.key.toLowerCase() !== key && !(event.altKey && letter === key)) return false;
    if (parts.includes("mod") !== (event.ctrlKey || event.metaKey)) return false;
    if (parts.includes("alt") !== event.altKey) return false;

    const symbol = key.length === 1 && !/[a-z0-9]/.test(key);
    return symbol || parts.includes("shift") === event.shiftKey;
}

/**
 * Whether an event came from a text field, where keys and pastes belong to the field. The code
 * editor counts too: it takes input through an element of its own that is neither a text
 * field nor editable content.
 */
export function isTypingTarget(target: EventTarget | null) {
    if (!(target instanceof HTMLElement)) return false;
    return (
        target.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
        target.closest(".monaco-editor") !== null
    );
}

/** Runs `handler` when `combo` is pressed anywhere on the page. */
export function useShortcut(
    combo: string,
    handler: (event: KeyboardEvent) => void,
    { allowInInputs = false, enabled = true }: { allowInInputs?: boolean; enabled?: boolean } = {}
) {
    const handlerRef = useRef(handler);

    useEffect(() => {
        handlerRef.current = handler;
    });

    useEffect(() => {
        if (!enabled) return;

        const onKeyDown = (event: KeyboardEvent) => {
            if (!matchesCombo(event, combo)) return;
            if (!allowInInputs && isTypingTarget(event.target)) return;

            event.preventDefault();
            handlerRef.current(event);
        };

        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [combo, allowInInputs, enabled]);
}
