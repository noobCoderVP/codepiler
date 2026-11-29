"use client";

import { Check } from "lucide-react";

export const QUESTION_INPUT_ID = "codepiler-question";

/** Moves the cursor into the question box, e.g. from the steps bar. */
export function focusQuestion() {
    document.getElementById(QUESTION_INPUT_ID)?.focus();
}

type Props = {
    value: string;
    presetLabel: string | null;
    onChange: (value: string) => void;
    onOpenInstructions: () => void;
};

/** The question is the point of the prompt, so it is always on screen rather than in a dialog. */
export default function QuestionBar({ value, presetLabel, onChange, onOpenInstructions }: Props) {
    return (
        <div
            data-tour="question"
            className="flex flex-col gap-1.5 border-b border-[var(--border)] bg-[var(--surface)] px-6 py-3"
        >
            <div className="flex items-center gap-2">
                <label
                    htmlFor={QUESTION_INPUT_ID}
                    className="text-xs font-semibold text-[var(--text-primary)]"
                >
                    Your question
                </label>
                {presetLabel && value.trim() && (
                    <span className="flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent)]">
                        <Check size={9} />
                        {presetLabel}
                    </span>
                )}
                <button
                    onClick={onOpenInstructions}
                    className="ml-auto text-[11px] font-semibold text-[var(--accent)] hover:underline"
                >
                    Task presets &amp; system prompt
                </button>
            </div>
            <textarea
                id={QUESTION_INPUT_ID}
                rows={2}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder="What do you want to ask about these files? It goes after the code."
                className="input resize-y px-3 py-2 text-sm leading-relaxed"
            />
        </div>
    );
}
