"use client";

import { Check, Minus } from "lucide-react";

type Props = {
    checked: boolean;
    indeterminate?: boolean;
    onChange: () => void;
    label?: string;
};

export default function Checkbox({ checked, indeterminate, onChange, label }: Props) {
    return (
        <button
            role="checkbox"
            aria-checked={indeterminate ? "mixed" : checked}
            aria-label={label ?? "Select item"}
            title={label}
            onClick={(e) => {
                e.stopPropagation();
                onChange();
            }}
            // on touch screens the tap area extends 8px past the 16px box
            className={`
                relative flex items-center justify-center
                max-md:before:absolute max-md:before:-inset-2 max-md:before:content-['']
                w-[16px] h-[16px]
                rounded-[4px]
                border
                shadow-sm
                transition
                ${
                    checked || indeterminate
                        ? "bg-[var(--accent)] border-[var(--accent)]"
                        : "border-[var(--border-strong)] bg-[var(--control)] hover:border-[var(--accent)]"
                }
            `}
        >
            {checked && <Check size={12} color="white" strokeWidth={3} />}

            {!checked && indeterminate && <Minus size={12} color="white" strokeWidth={3} />}
        </button>
    );
}
