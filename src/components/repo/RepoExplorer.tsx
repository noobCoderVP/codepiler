"use client";

import { useEffect, useRef, useState } from "react";
import { FolderTree, Search } from "lucide-react";
import { useRepoStore } from "@/store/repo-store";
import RepoUpload from "./RepoUpload";
import RepoTree, { REVEAL_EVENT } from "./RepoTree";
import SearchPanel, { OPEN_SEARCH_EVENT } from "./SearchPanel";
import SelectedFilesPanel from "./SelectedFilesPanel";

type Mode = "files" | "search";

export default function RepoExplorer() {
    const hasFiles = useRepoStore((s) => s.files.length > 0);
    const [mode, setMode] = useState<Mode>("files");
    const searchInput = useRef<HTMLInputElement>(null);
    // bumped to focus the search box once it is shown
    const [focusSearch, setFocusSearch] = useState(0);

    useEffect(() => {
        if (focusSearch === 0) return;
        searchInput.current?.focus();
        searchInput.current?.select();
    }, [focusSearch]);

    useEffect(() => {
        const onOpenSearch = () => {
            setMode("search");
            setFocusSearch((n) => n + 1);
        };
        // showing a file in the tree needs the tree
        const onReveal = (event: Event) => {
            if (!(event as CustomEvent<{ quiet: boolean }>).detail.quiet) setMode("files");
        };
        window.addEventListener(OPEN_SEARCH_EVENT, onOpenSearch);
        window.addEventListener(REVEAL_EVENT, onReveal);
        return () => {
            window.removeEventListener(OPEN_SEARCH_EVENT, onOpenSearch);
            window.removeEventListener(REVEAL_EVENT, onReveal);
        };
    }, []);

    const shown = hasFiles ? mode : "files";

    return (
        <div className="flex h-full flex-col">
            <div className="border-b border-[var(--border)] px-4 py-2">
                <RepoUpload />
            </div>

            {hasFiles && (
                <div
                    role="tablist"
                    aria-label="File panel"
                    className="flex border-b border-[var(--border)] px-3"
                >
                    {(
                        [
                            { key: "files", label: "Files", icon: FolderTree, title: "Your files" },
                            {
                                key: "search",
                                label: "Search",
                                icon: Search,
                                title: "Search in all files (Ctrl+Shift+F)"
                            }
                        ] as const
                    ).map(({ key, label, icon: Icon, title }) => (
                        <button
                            key={key}
                            role="tab"
                            aria-selected={shown === key}
                            title={title}
                            onClick={() =>
                                key === "search"
                                    ? window.dispatchEvent(new Event(OPEN_SEARCH_EVENT))
                                    : setMode(key)
                            }
                            className={`-mb-px flex items-center gap-1.5 border-b-2 px-2.5 py-1.5 text-xs font-semibold transition ${
                                shown === key
                                    ? "border-[var(--accent)] text-[var(--text-primary)]"
                                    : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            }`}
                        >
                            <Icon size={13} />
                            {label}
                        </button>
                    ))}
                </div>
            )}

            {/* both stay mounted, so the tree's state and the last search survive switching */}
            <div className={shown === "files" ? "flex-1 overflow-auto p-3" : "hidden"}>
                <RepoTree />
            </div>
            {hasFiles && (
                <div className={shown === "search" ? "flex min-h-0 flex-1 flex-col p-3" : "hidden"}>
                    <SearchPanel inputRef={searchInput} />
                </div>
            )}

            <SelectedFilesPanel />
        </div>
    );
}
