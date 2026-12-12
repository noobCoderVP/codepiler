"use client";

import { AlertCircle, CheckCircle2, ExternalLink, X } from "lucide-react";
import { useToastStore } from "@/store/toast-store";

export default function Toaster() {
    const toasts = useToastStore((s) => s.toasts);
    const dismiss = useToastStore((s) => s.dismiss);

    return (
        // top right, under the header: at the bottom they would cover the Copy button
        <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed inset-x-4 top-[4.5rem] z-[70] flex flex-col items-end gap-2 md:left-auto md:right-4"
        >
            {toasts.map((t) => {
                const Icon = t.tone === "error" ? AlertCircle : CheckCircle2;

                return (
                    <div
                        key={t.id}
                        className="pointer-events-auto w-full max-w-sm rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-3 shadow-[var(--shadow-lg)]"
                    >
                        <div className="flex items-start gap-2.5">
                            <Icon
                                size={16}
                                className={`mt-0.5 shrink-0 ${t.tone === "error" ? "text-[var(--danger)]" : "text-[var(--success)]"}`}
                            />
                            <div className="min-w-0 flex-1">
                                <p className="text-sm font-semibold text-[var(--text-primary)]">
                                    {t.title}
                                </p>
                                {t.description && (
                                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                                        {t.description}
                                    </p>
                                )}
                            </div>
                            <button
                                onClick={() => dismiss(t.id)}
                                aria-label="Dismiss"
                                className="shrink-0 rounded p-0.5 text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
                            >
                                <X size={14} />
                            </button>
                        </div>

                        {t.actions && t.actions.length > 0 && (
                            <div className="mt-2.5 flex flex-wrap gap-1.5 pl-[26px]">
                                {t.actions.map((action) =>
                                    "href" in action ? (
                                        <a
                                            key={action.label}
                                            href={action.href}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="btn btn-secondary btn-sm"
                                        >
                                            {action.label}
                                            <ExternalLink size={11} className="opacity-60" />
                                        </a>
                                    ) : (
                                        <button
                                            key={action.label}
                                            onClick={() => {
                                                dismiss(t.id);
                                                action.onClick();
                                            }}
                                            className="btn btn-secondary btn-sm"
                                        >
                                            {action.label}
                                        </button>
                                    )
                                )}
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}
