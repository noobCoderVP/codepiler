"use client";

import { useEffect, useRef, useState } from "react";
import { FolderTree, Minimize2, PanelLeftOpen } from "lucide-react";
import {
    Group,
    Panel,
    PanelImperativeHandle,
    Separator,
    useGroupRef,
    usePanelRef
} from "react-resizable-panels";
import AppHeader, { TOGGLE_EXPLORER_EVENT } from "./AppHeader";
import MobileWorkspace from "./MobileWorkspace";

import AppTutorial from "../app/AppTutorial";
import RepoExplorer from "../repo/RepoExplorer";
import { REVEAL_EVENT, SHOW_LARGEST_EVENT } from "../repo/RepoTree";
import { OPEN_SEARCH_EVENT } from "../repo/SearchPanel";
import OneFileViewer from "../viewer/OneFileViewer";

import { startDepsSync } from "@/lib/deps/deps";
import { parseSavedLayout } from "@/lib/saved-layout";
import { NARROW, useMediaQuery } from "@/lib/use-media-query";
import { useModKey } from "@/lib/use-mod-key";
import { useShortcut } from "@/lib/use-shortcut";
import { useSelectionStore } from "@/store/selection-store";
import { toggleZen, useZenStore } from "@/store/ui-store";
import { initWorkspaceStorage } from "@/store/workspace-persist";

// v2: the file panel's default became a fixed width; sizes saved under the old key held the
// wider percentage default
const LAYOUT_STORAGE_KEY = "codepiler_workspace_layout_v2";
/** A fixed width like an editor's sidebar, so the code gets the rest of a wide screen. */
const DEFAULT_EXPLORER_PX = 260;
/** Below this the file names and toolbar no longer fit. */
const MIN_EXPLORER_PX = 220;
/** The ids of the panels below, in order; saved sizes must have one for each. */
const PANEL_IDS = ["explorer", "prompt"];

const separatorClass =
    "relative bg-[var(--border)] outline-none transition-colors data-[separator=hover]:bg-[var(--accent)] data-[separator=active]:bg-[var(--accent)] focus-visible:bg-[var(--accent)]";

export default function MainLayout() {
    const narrow = useMediaQuery(NARROW);
    const zen = useZenStore((s) => s.zen);

    // brings back the project open before a reload, then keeps it as it changes
    useEffect(initWorkspaceStorage, []);
    // finds what each file imports, for the tree's right-click menu and the status bar
    useEffect(startDepsSync, []);
    useShortcut("alt+shift+z", toggleZen, { allowInInputs: true });

    return (
        <div
            data-zen={zen || undefined}
            className="flex h-screen flex-col"
            style={{ background: "var(--background)" }}
        >
            {/* Zen mode hides these with CSS, so nothing remounts and the layout stays saved */}
            <div className="zen-hide">
                <AppHeader />
            </div>
            <AppTutorial />

            <main className="min-h-0 flex-1 bg-[var(--surface)]">
                {narrow ? <MobileWorkspace /> : <SideBySideWorkspace />}
            </main>

            {zen && (
                <button
                    onClick={toggleZen}
                    className="btn btn-secondary btn-sm fixed bottom-3 right-5 z-40 opacity-60 shadow-md transition hover:opacity-100"
                >
                    <Minimize2 size={12} />
                    Exit Zen (Alt+Shift+Z)
                </button>
            )}
        </div>
    );
}

function SideBySideWorkspace() {
    const groupRef = useGroupRef();
    const explorerRef = usePanelRef();
    const [collapsed, setCollapsed] = useState(false);
    // the group reports its default layout on mount; saving that would overwrite the saved one
    const restored = useRef(false);

    // Saved sizes are applied after mount: the server renders the defaults, and reading
    // storage during render would make the two disagree.
    useEffect(() => {
        let saved: Record<string, number> | null = null;
        try {
            saved = parseSavedLayout(localStorage.getItem(LAYOUT_STORAGE_KEY), PANEL_IDS);
        } catch {
            // unavailable storage: keep the defaults
        }

        if (saved) groupRef.current?.setLayout(saved);
        restored.current = true;
    }, [groupRef]);

    // the header button and Ctrl+B both go through the same event
    useShortcut("mod+b", () => window.dispatchEvent(new Event(TOGGLE_EXPLORER_EVENT)), {
        allowInInputs: true
    });

    useEffect(() => {
        const onToggle = () => {
            const panel = explorerRef.current;
            if (panel?.isCollapsed()) expandExplorer(panel);
            else panel?.collapse();
        };
        // the by-size list is in the file panel, so it has to be open to be seen
        const onShowLargest = () => {
            const panel = explorerRef.current;
            if (panel?.isCollapsed()) expandExplorer(panel);
        };
        // asking to see a file in the tree opens the panel; following the open file doesn't
        const onReveal = (event: Event) => {
            if (!(event as CustomEvent<{ quiet: boolean }>).detail.quiet) onShowLargest();
        };
        window.addEventListener(TOGGLE_EXPLORER_EVENT, onToggle);
        window.addEventListener(SHOW_LARGEST_EVENT, onShowLargest);
        window.addEventListener(REVEAL_EVENT, onReveal);
        window.addEventListener(OPEN_SEARCH_EVENT, onShowLargest);
        return () => {
            window.removeEventListener(OPEN_SEARCH_EVENT, onShowLargest);
            window.removeEventListener(TOGGLE_EXPLORER_EVENT, onToggle);
            window.removeEventListener(SHOW_LARGEST_EVENT, onShowLargest);
            window.removeEventListener(REVEAL_EVENT, onReveal);
        };
    }, [explorerRef]);

    return (
        <Group
            groupRef={groupRef}
            orientation="horizontal"
            className="flex h-full"
            onLayoutChanged={(layout) => {
                if (!restored.current) return;
                try {
                    localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(layout));
                } catch {
                    // storage unavailable: the sizes just aren't remembered
                }
            }}
        >
            <Panel
                id="explorer"
                className="zen-hide"
                panelRef={explorerRef}
                defaultSize={`${DEFAULT_EXPLORER_PX}px`}
                minSize={`${MIN_EXPLORER_PX}px`}
                maxSize="50%"
                collapsible
                collapsedSize="44px"
                onResize={() => setCollapsed(explorerRef.current?.isCollapsed() ?? false)}
            >
                {collapsed && (
                    <CollapsedExplorer
                        onExpand={() => explorerRef.current && expandExplorer(explorerRef.current)}
                    />
                )}
                {/* kept mounted while collapsed, so search, filters and open folders survive */}
                <div className={collapsed ? "hidden" : "flex h-full flex-col"}>
                    <RepoExplorer />
                </div>
            </Panel>

            {/* double-clicking the divider restores the default sizes */}
            <Separator className={`zen-hide w-px ${separatorClass}`} />

            <Panel id="prompt" minSize="40%">
                <div className="flex h-full flex-col">
                    <OneFileViewer />
                </div>
            </Panel>
        </Group>
    );
}

/**
 * A panel restored collapsed after a reload has no earlier width to return to and would
 * open at its minimum, so it opens at the default width instead.
 */
function expandExplorer(panel: PanelImperativeHandle) {
    panel.expand();
    if (panel.getSize().inPixels <= MIN_EXPLORER_PX + 1) panel.resize(`${DEFAULT_EXPLORER_PX}px`);
}

/** The slim bar left when the file panel is collapsed; it keeps the selection count visible. */
function CollapsedExplorer({ onExpand }: { onExpand: () => void }) {
    const count = useSelectionStore((s) => s.selected.size);
    const mod = useModKey();

    return (
        <div className="flex h-full flex-col items-center gap-3 bg-[var(--surface-muted)] py-3">
            <button
                onClick={onExpand}
                aria-label={`Show the file panel (${mod}+B)`}
                title={`Show the file panel (${mod}+B)`}
                className="btn btn-ghost btn-icon"
            >
                <PanelLeftOpen size={16} />
            </button>
            <button
                onClick={onExpand}
                title={`${count} file${count === 1 ? "" : "s"} selected`}
                className="flex flex-col items-center gap-1 text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
            >
                <FolderTree size={15} />
                <span className="rounded-full bg-[var(--accent-soft)] px-1.5 text-[10px] font-semibold tabular-nums text-[var(--accent)]">
                    {count}
                </span>
            </button>
        </div>
    );
}
