"use client";

import { useShortcut } from "@/lib/use-shortcut";
import { closeActiveTab, cycleTabs, flushEdits } from "@/store/editor-store";
import { toast } from "@/store/toast-store";
import { toggleWordWrap } from "@/store/ui-store";

/**
 * Editor shortcuts. Browsers keep Ctrl+W, Ctrl+Tab and Ctrl+PageUp/PageDown for their own
 * tabs, so open files use Alt instead. All of them work while typing in the editor.
 */
export function useEditorShortcuts({ onQuickOpen }: { onQuickOpen: () => void }) {
    const inInputs = { allowInInputs: true };

    useShortcut("mod+p", onQuickOpen, inInputs);
    useShortcut("alt+w", closeActiveTab, inInputs);
    useShortcut("alt+pagedown", () => cycleTabs(1), inInputs);
    useShortcut("alt+pageup", () => cycleTabs(-1), inInputs);
    useShortcut("alt+z", toggleWordWrap, inInputs);

    // out of habit people press Ctrl+S, which would save the web page instead
    useShortcut(
        "mod+s",
        () => {
            flushEdits();
            toast({
                key: "save",
                title: "Your edits are already in the prompt",
                description:
                    "Edits apply as you type. To keep them after you leave, save a session from the Prompt tab."
            });
        },
        inInputs
    );
}
