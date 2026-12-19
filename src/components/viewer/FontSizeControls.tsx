"use client";

import { MAX_FONT_SIZE, MIN_FONT_SIZE } from "@/store/ui-store";

type Props = {
    fontSize: number;
    setFontSize: (size: number) => void;
};

const buttonClass =
    "rounded-md px-2 py-0.5 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--surface-muted)]";

/** Floats over the editor's top-right corner: it changes the view, not the prompt. */
export default function FontSizeControls({ fontSize, setFontSize }: Props) {
    return (
        <div className="flex items-center rounded-lg border border-[var(--border)] bg-[var(--surface)]/90 p-0.5 opacity-70 shadow-[var(--shadow-sm)] backdrop-blur transition hover:opacity-100 focus-within:opacity-100">
            <button
                onClick={() => setFontSize(Math.max(MIN_FONT_SIZE, fontSize - 1))}
                aria-label="Smaller text"
                title="Smaller text"
                className={buttonClass}
            >
                A-
            </button>
            <button
                onClick={() => setFontSize(Math.min(MAX_FONT_SIZE, fontSize + 1))}
                aria-label="Larger text"
                title="Larger text"
                className={buttonClass}
            >
                A+
            </button>
        </div>
    );
}
