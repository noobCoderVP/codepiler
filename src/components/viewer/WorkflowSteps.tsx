"use client";

import { Check } from "lucide-react";

type Props = {
    selectedCount: number;
    hasQuestion: boolean;
    exported: boolean;
    onFocusQuestion: () => void;
};

type StepState = "done" | "current" | "todo";

export default function WorkflowSteps({
    selectedCount,
    hasQuestion,
    exported,
    onFocusQuestion
}: Props) {
    const hasSelection = selectedCount > 0;

    // An optional step is never "current": with files selected, the next step is Copy.
    const steps: { label: string; state: StepState; optional?: boolean; onClick?: () => void }[] = [
        { label: "Import", state: "done" },
        { label: "Select files", state: hasSelection ? "done" : "current" },
        {
            label: "Ask your question (optional)",
            state: hasQuestion ? "done" : "todo",
            optional: true,
            onClick: onFocusQuestion
        },
        {
            label: "Copy & paste into your AI",
            state: exported ? "done" : hasSelection ? "current" : "todo"
        }
    ];

    const hint = !hasSelection
        ? "Tick the files you want the AI to see in the left panel."
        : exported
          ? "Done! Paste it into your AI chat. Change the files or the question any time and copy again."
          : hasQuestion
            ? "Looks good. Copy the prompt and paste it into ChatGPT, Claude or Gemini."
            : "Type your question below, then copy the prompt.";

    return (
        <div className="flex min-w-0 flex-col gap-1.5">
            <ol className="flex flex-wrap items-center gap-1.5" aria-label="Progress">
                {steps.map((step, index) => {
                    const content = (
                        <>
                            <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${
                                    step.state === "done"
                                        ? "bg-[var(--success)] text-white"
                                        : step.state === "current"
                                          ? "bg-[var(--accent)] text-white"
                                          : "bg-[var(--surface-subtle)] text-[var(--text-secondary)]"
                                }`}
                            >
                                {step.state === "done" ? (
                                    <Check size={10} strokeWidth={3} />
                                ) : (
                                    index + 1
                                )}
                            </span>
                            {step.label}
                        </>
                    );

                    const className = `flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                        step.state === "current"
                            ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                            : "border-[var(--border)] text-[var(--text-secondary)]"
                    } ${step.optional && step.state !== "done" ? "border-dashed" : ""}`;

                    return (
                        <li key={step.label} className="flex items-center gap-1.5">
                            {index > 0 && <span className="h-px w-3 bg-[var(--border)]" />}
                            {step.onClick ? (
                                <button
                                    onClick={step.onClick}
                                    className={`${className} transition hover:border-[var(--accent)]`}
                                    aria-current={step.state === "current" ? "step" : undefined}
                                >
                                    {content}
                                </button>
                            ) : (
                                <span
                                    className={className}
                                    aria-current={step.state === "current" ? "step" : undefined}
                                >
                                    {content}
                                </span>
                            )}
                        </li>
                    );
                })}
            </ol>
            <p className="text-xs text-[var(--text-secondary)]">{hint}</p>
        </div>
    );
}
