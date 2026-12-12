"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { CircleHelp, PanelLeft } from "lucide-react";
import ThemeToggle from "./ThemeToggle";
import KeyboardShortcutsDialog from "@/components/app/KeyboardShortcutsDialog";
import { useShortcut } from "@/lib/use-shortcut";
import { useModKey } from "@/lib/use-mod-key";
import { GITHUB_URL } from "@/lib/seo";
import { useRepoStore } from "@/store/repo-store";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";

/** Dispatched on window to show or hide the file panel. */
export const TOGGLE_EXPLORER_EVENT = "codepiler:toggle-explorer";
/** Dispatched on window to start the guided tour. */
export const START_TUTORIAL_EVENT = "codepiler:start-tutorial";
/** Dispatched on window to show the keyboard shortcuts. */
export const SHOW_SHORTCUTS_EVENT = "codepiler:show-shortcuts";

/** The workspace's own slim bar: the marketing header is too tall for a full-screen tool. */
export default function AppHeader() {
    const repoName = useRepoStore((s) => s.repoName);
    const [shortcutsOpen, setShortcutsOpen] = useState(false);
    const mod = useModKey();

    useShortcut("?", () => setShortcutsOpen(true));
    useEffect(() => {
        const show = () => setShortcutsOpen(true);
        window.addEventListener(SHOW_SHORTCUTS_EVENT, show);
        return () => window.removeEventListener(SHOW_SHORTCUTS_EVENT, show);
    }, []);

    return (
        <header className="flex h-11 shrink-0 items-center gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3">
            <button
                onClick={() => window.dispatchEvent(new Event(TOGGLE_EXPLORER_EVENT))}
                aria-label={`Show or hide the file panel (${mod}+B)`}
                title={`Show or hide the file panel (${mod}+B)`}
                className="btn btn-ghost btn-icon hidden md:inline-flex"
            >
                <PanelLeft size={16} />
            </button>

            <Link href="/" className="flex shrink-0 items-center gap-2">
                <Image src="/favicon.svg" alt="" width={20} height={20} />
                <span className="text-sm font-semibold text-[var(--text-primary)]">CodePiler</span>
            </Link>

            {repoName && (
                <span
                    title={repoName}
                    className="min-w-0 truncate text-sm text-[var(--text-secondary)]"
                >
                    / {repoName}
                </span>
            )}

            <nav className="ml-auto flex shrink-0 items-center gap-1">
                <Link href="/docs" className="btn btn-ghost">
                    Docs
                </Link>

                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <button aria-label="Help" title="Help" className="btn btn-ghost btn-icon">
                            <CircleHelp size={16} />
                        </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        <DropdownMenuItem
                            onSelect={() => window.dispatchEvent(new Event(START_TUTORIAL_EVENT))}
                        >
                            Take the tour
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => setShortcutsOpen(true)}>
                            Keyboard shortcuts
                        </DropdownMenuItem>
                        <DropdownMenuItem
                            onSelect={() => window.open(GITHUB_URL, "_blank", "noopener")}
                        >
                            Source code on GitHub
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>

                <ThemeToggle className="btn btn-ghost btn-icon" />
            </nav>

            <KeyboardShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
        </header>
    );
}
