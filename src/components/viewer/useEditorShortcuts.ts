"use client";

import { useEffect, useRef } from "react";
import { useShortcut } from "@/lib/use-shortcut";
import {
    closeActiveTab,
    cycleTabs,
    flushEdits,
    openMarkdownPreview,
    reopenClosedTab,
    showRecentTab,
    splitRight
} from "@/store/editor-store";
import { toast } from "@/store/toast-store";
import { toggleWordWrap } from "@/store/ui-store";
import { openSearch } from "@/components/repo/SearchPanel";
import { runEditorAction } from "./commands";
import { activeCodeEditor, focusEditorGroup } from "./EditorGroup";
import { OPEN_COMMANDS_EVENT } from "./editor-keys";

/**
 * Editor shortcuts. Browsers keep Ctrl+W, Ctrl+Tab and Ctrl+PageUp/PageDown for their own
 * tabs, so open files use Alt instead; Ctrl+1 to 9 switch browser tabs, so groups use Alt+1
 * and Alt+2. All of them work while typing in the editor.
 */
export function useEditorShortcuts({ onQuickOpen }: { onQuickOpen: (text?: string) => void }) {
    const inInputs = { allowInInputs: true };

    // F1 inside the code editor, which keeps the key for itself, asks through an event
    const openCommands = useRef(() => onQuickOpen(">"));
    useEffect(() => {
        openCommands.current = () => onQuickOpen(">");
    });
    useEffect(() => {
        const open = () => openCommands.current();
        window.addEventListener(OPEN_COMMANDS_EVENT, open);
        return () => window.removeEventListener(OPEN_COMMANDS_EVENT, open);
    }, []);

    useShortcut("mod+p", () => onQuickOpen(), inInputs);
    // Firefox keeps Ctrl+Shift+P for a private window, so F1 opens the commands too
    useShortcut("mod+shift+p", () => onQuickOpen(">"), inInputs);
    useShortcut("f1", () => onQuickOpen(">"), inInputs);
    // inside the editor, the editor itself handles it
    useShortcut("mod+shift+o", () => runEditorAction("editor.action.quickOutline"));
    useShortcut("alt+w", closeActiveTab, inInputs);
    useShortcut("alt+pagedown", () => cycleTabs(1), inInputs);
    useShortcut("alt+pageup", () => cycleTabs(-1), inInputs);
    useShortcut("alt+shift+pageup", () => showRecentTab(1), inInputs);
    useShortcut("alt+shift+pagedown", () => showRecentTab(-1), inInputs);
    // Ctrl+Shift+T is the browser's own
    useShortcut("alt+shift+t", reopenClosedTab, inInputs);
    // outside text fields only: in them it pastes as plain text (Markdown files bind it themselves)
    useShortcut("mod+shift+v", () => openMarkdownPreview());
    useShortcut("alt+z", toggleWordWrap, inInputs);
    useShortcut("mod+\\", () => splitRight(), inInputs);
    useShortcut("alt+1", () => focusEditorGroup(0), inInputs);
    useShortcut("alt+2", () => focusEditorGroup(1), inInputs);
    useShortcut(
        "mod+shift+f",
        () => {
            // a selection on one line is what to search for, as in editors
            const editor = activeCodeEditor();
            const selection = editor?.getSelection();
            const text =
                selection &&
                !selection.isEmpty() &&
                selection.startLineNumber === selection.endLineNumber
                    ? editor?.getModel()?.getValueInRange(selection)
                    : undefined;
            openSearch(text);
        },
        inInputs
    );

    // out of habit people press Ctrl+S, which would save the web page instead
    useShortcut(
        "mod+s",
        () => {
            flushEdits();
            toast({
                key: "save",
                title: "Your edits are already in the prompt",
                description:
                    "Edits apply as you type and are kept in this browser, so a reload brings them back. To keep this version for later, save a session from the Prompt tab."
            });
        },
        inInputs
    );
}
