"use client";

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle
} from "@/components/ui/dialog";

const SHORTCUTS = [
    { keys: ["Ctrl / ⌘", "Enter"], action: "Copy the prompt" },
    { keys: ["Ctrl / ⌘", "P"], action: "Go to a file by name" },
    { keys: ["Ctrl / ⌘", "B"], action: "Show or hide the file panel" },
    { keys: ["/"], action: "Search files" },
    { keys: ["Alt", "W"], action: "Close the open file" },
    { keys: ["Alt", "PgUp / PgDn"], action: "Switch tabs" },
    { keys: ["Alt", "Z"], action: "Wrap long lines" },
    { keys: ["Ctrl / ⌘", "\\"], action: "Open the file to the side" },
    { keys: ["Alt", "1 / 2"], action: "Move to the left or right editor group" },
    { keys: ["F12"], action: "Open the file under the cursor in the prompt" },
    { keys: ["Ctrl / ⌘", "Shift", "F"], action: "Search the text of every file" },
    { keys: ["Ctrl / ⌘", "Shift", "P"], action: "Run a command (or F1)" },
    { keys: ["Ctrl / ⌘", "Shift", "O"], action: "Go to a function or class" },
    { keys: ["Ctrl / ⌘", "F"], action: "Find in the editor" },
    { keys: ["Ctrl / ⌘", "H"], action: "Replace in a file" },
    { keys: ["Ctrl / ⌘", "G"], action: "Go to a line" },
    { keys: ["?"], action: "Show these shortcuts" },
    { keys: ["Esc"], action: "Close a dialog" }
];

export default function KeyboardShortcutsDialog({
    open,
    onOpenChange
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                className="w-[calc(100%-2rem)] max-w-md"
                onClose={() => onOpenChange(false)}
            >
                <DialogHeader>
                    <DialogTitle>Keyboard shortcuts</DialogTitle>
                    <DialogDescription>
                        Ctrl/⌘+Enter and the Alt shortcuts also work while typing. On a Mac, Alt is
                        Option.
                    </DialogDescription>
                </DialogHeader>

                <ul className="max-h-[65vh] divide-y divide-[var(--border)] overflow-y-auto px-6 py-2">
                    {SHORTCUTS.map(({ keys, action }) => (
                        <li key={action} className="flex items-center justify-between gap-4 py-2.5">
                            <span className="text-sm text-[var(--text-primary)]">{action}</span>
                            <span className="flex shrink-0 items-center gap-1">
                                {keys.map((key) => (
                                    <kbd
                                        key={key}
                                        className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-primary)] shadow-[var(--shadow-control)]"
                                    >
                                        {key}
                                    </kbd>
                                ))}
                            </span>
                        </li>
                    ))}
                </ul>
            </DialogContent>
        </Dialog>
    );
}
