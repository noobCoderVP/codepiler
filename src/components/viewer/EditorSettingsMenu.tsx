"use client";

import { Settings2 } from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { useUiStore } from "@/store/ui-store";

type Settings = ReturnType<typeof useUiStore.getState>;

/** One setting's choices, as a group of rows with a tick on the one in use. */
function Choices<K extends "lineNumbers" | "whitespace" | "tabSize">({
    setting,
    label,
    options
}: {
    setting: K;
    label: string;
    options: [Settings[K], string][];
}) {
    const value = useUiStore((s) => s[setting]);
    return (
        <>
            <DropdownMenuLabel>{label}</DropdownMenuLabel>
            {options.map(([option, text]) => (
                <DropdownMenuCheckboxItem
                    key={String(option)}
                    checked={value === option}
                    onCheckedChange={() => useUiStore.setState({ [setting]: option })}
                >
                    {text}
                </DropdownMenuCheckboxItem>
            ))}
        </>
    );
}

/** Settings for the file editors, kept in this browser, from a button in the status bar. */
export default function EditorSettingsMenu({ className }: { className: string }) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <button aria-label="Editor settings" title="Editor settings" className={className}>
                    <Settings2 size={12} />
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                <Choices
                    setting="lineNumbers"
                    label="Line numbers"
                    options={[
                        ["on", "On"],
                        ["relative", "Relative to the cursor"],
                        ["off", "Off"]
                    ]}
                />
                <DropdownMenuSeparator />
                <Choices
                    setting="whitespace"
                    label="Show spaces and tabs"
                    options={[
                        ["selection", "In selected text"],
                        ["all", "Everywhere"],
                        ["none", "Never"]
                    ]}
                />
                <DropdownMenuSeparator />
                <Choices
                    setting="tabSize"
                    label="Indent width"
                    options={[
                        ["auto", "As in each file"],
                        [2, "2"],
                        [4, "4"],
                        [8, "8"]
                    ]}
                />
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
