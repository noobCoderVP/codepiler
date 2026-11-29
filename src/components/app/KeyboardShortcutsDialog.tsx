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
    { keys: ["Ctrl / ⌘", "B"], action: "Show or hide the file panel" },
    { keys: ["/"], action: "Search files" },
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
                        Ctrl/⌘+Enter works while typing your question.
                    </DialogDescription>
                </DialogHeader>

                <ul className="divide-y divide-[var(--border)] px-6 py-2">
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
