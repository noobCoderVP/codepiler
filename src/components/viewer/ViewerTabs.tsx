"use client";

import { Braces, FileCode2, FileJson2, FileText } from "lucide-react";
import { ViewerFormat } from "@/lib/viewer-formatters";
import Checkbox from "@/components/ui/checkbox";

type Props = {
    value: ViewerFormat;
    onChange: (f: ViewerFormat) => void;
    includeTree: boolean;
    onIncludeTreeChange: (include: boolean) => void;
};

const tabs: { value: ViewerFormat; label: string; icon: typeof FileText }[] = [
    { value: "text", label: "Text", icon: FileText },
    { value: "json", label: "JSON", icon: FileJson2 },
    { value: "xml", label: "XML", icon: Braces },
    { value: "markdown", label: "Markdown", icon: FileCode2 }
];

/** Settings that change what goes into the prompt: its format and the optional project tree. */
export default function ViewerTabs({ value, onChange, includeTree, onIncludeTreeChange }: Props) {
    return (
        <div
            data-tour="viewer-tabs"
            className="flex min-h-10 flex-wrap items-center gap-x-4 gap-y-2 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-1.5"
        >
            <div
                role="tablist"
                aria-label="Prompt format"
                className="flex rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-0.5"
            >
                {tabs.map((tab) => {
                    const Icon = tab.icon;
                    const active = value === tab.value;

                    return (
                        <button
                            key={tab.value}
                            role="tab"
                            aria-selected={active}
                            onClick={() => onChange(tab.value)}
                            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                                active
                                    ? "bg-[var(--control)] text-[var(--text-primary)] shadow-[var(--shadow-control)]"
                                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            }`}
                        >
                            <Icon size={13} />
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            <div
                className="flex items-center gap-2 text-xs text-[var(--text-secondary)]"
                title="Add an outline of every imported file, so the AI knows the project's layout"
            >
                <Checkbox
                    checked={includeTree}
                    onChange={() => onIncludeTreeChange(!includeTree)}
                    label="Include project tree"
                />
                <span
                    className="cursor-pointer select-none"
                    onClick={() => onIncludeTreeChange(!includeTree)}
                >
                    Project tree
                </span>
            </div>
        </div>
    );
}
