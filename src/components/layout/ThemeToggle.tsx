"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { Monitor, Moon, Sun } from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";

const noopSubscribe = () => () => {};

const OPTIONS = [
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
    { value: "system", label: "Match my system", icon: Monitor }
] as const;

/** Light, Dark or System: a two-way toggle would lose "follow my system" after one click. */
export default function ThemeToggle({
    className = "btn btn-secondary btn-icon h-9 w-9"
}: {
    className?: string;
}) {
    const { theme, resolvedTheme, setTheme } = useTheme();
    // the theme is only known on the client; render the default icon during SSR
    const mounted = useSyncExternalStore(
        noopSubscribe,
        () => true,
        () => false
    );
    const Icon = mounted && resolvedTheme === "dark" ? Moon : Sun;

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <button aria-label="Theme" title="Theme" className={className}>
                    <Icon size={16} />
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                {OPTIONS.map(({ value, label, icon: OptionIcon }) => (
                    <DropdownMenuItem
                        key={value}
                        checked={mounted && theme === value}
                        onSelect={() => setTheme(value)}
                    >
                        <span className="flex items-center gap-2">
                            <OptionIcon size={13} className="opacity-70" />
                            {label}
                        </span>
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
