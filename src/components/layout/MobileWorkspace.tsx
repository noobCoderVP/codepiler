"use client";

import { useEffect } from "react";
import { FileCode2, FolderTree } from "lucide-react";
import RepoExplorer from "../repo/RepoExplorer";
import OneFileViewer from "../viewer/OneFileViewer";
import { useSelectionStore } from "@/store/selection-store";
import { useUiStore } from "@/store/ui-store";
import { useViewerStore } from "@/store/viewer-store";

const TABS = [
    { id: "files", label: "Files", icon: FolderTree },
    { id: "prompt", label: "Prompt", icon: FileCode2 }
] as const;

/**
 * Phones get one panel at a time with tabs at the bottom, instead of two panels squeezed
 * on top of each other. Both stay mounted so switching keeps scroll position and state.
 */
export default function MobileWorkspace() {
    const tab = useUiStore((s) => s.mobileTab);
    const selectedCount = useSelectionStore((s) => s.selected.size);

    // opening a file from the list, or importing a project, shows it in the Prompt tab
    useEffect(
        () =>
            useViewerStore.subscribe((state, prev) => {
                const opened =
                    (state.previewPath && state.previewPath !== prev.previewPath) ||
                    state.activePath !== prev.activePath;
                if (opened) useUiStore.setState({ mobileTab: "prompt" });
            }),
        []
    );

    return (
        <div className="flex h-full flex-col">
            <div className="min-h-0 flex-1">
                <div
                    id="mobile-panel-files"
                    role="tabpanel"
                    className={tab === "files" ? "flex h-full flex-col" : "hidden"}
                >
                    <RepoExplorer />
                </div>
                <div
                    id="mobile-panel-prompt"
                    role="tabpanel"
                    className={tab === "prompt" ? "flex h-full flex-col" : "hidden"}
                >
                    <OneFileViewer />
                </div>
            </div>

            <nav
                role="tablist"
                aria-label="Workspace"
                className="flex shrink-0 border-t border-[var(--border)] bg-[var(--surface)] pb-[env(safe-area-inset-bottom)]"
            >
                {TABS.map(({ id, label, icon: Icon }) => {
                    const active = tab === id;
                    return (
                        <button
                            key={id}
                            role="tab"
                            aria-selected={active}
                            aria-controls={`mobile-panel-${id}`}
                            onClick={() => useUiStore.setState({ mobileTab: id })}
                            className={`flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition ${
                                active
                                    ? "text-[var(--accent)]"
                                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            }`}
                        >
                            <span className="relative">
                                <Icon size={19} />
                                {id === "files" && selectedCount > 0 && (
                                    <span className="absolute -right-3.5 -top-1.5 rounded-full bg-[var(--accent)] px-1 text-[9px] font-bold tabular-nums text-white">
                                        {selectedCount}
                                    </span>
                                )}
                            </span>
                            {label}
                        </button>
                    );
                })}
            </nav>
        </div>
    );
}
