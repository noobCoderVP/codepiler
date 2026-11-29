"use client";

import { useEffect, useRef, useState } from "react";
import { FolderTree, PanelLeftOpen } from "lucide-react";
import {
    Group,
    Panel,
    PanelImperativeHandle,
    Separator,
    useGroupRef,
    usePanelRef
} from "react-resizable-panels";
import AppHeader, { TOGGLE_EXPLORER_EVENT } from "./AppHeader";

import AppTutorial from "../app/AppTutorial";
import RepoExplorer from "../repo/RepoExplorer";
import OneFileViewer from "../viewer/OneFileViewer";

import { NARROW, useMediaQuery } from "@/lib/use-media-query";
import { useShortcut } from "@/lib/use-shortcut";
import { useSelectionStore } from "@/store/selection-store";

const LAYOUT_STORAGE_KEY = "codepiler_workspace_layout";
const DEFAULT_EXPLORER_SIZE = "29%";
/** Below this width the file panel starts wider, so file names stay readable. */
const COMPACT_WIDTH = 1100;

const separatorClass =
    "relative bg-[var(--border)] outline-none transition-colors data-[separator=hover]:bg-[var(--accent)] data-[separator=active]:bg-[var(--accent)] focus-visible:bg-[var(--accent)]";

export default function MainLayout() {
    const narrow = useMediaQuery(NARROW);

    return (
        <div className="flex h-screen flex-col" style={{ background: "var(--background)" }}>
            <AppHeader />
            <AppTutorial />

            <main className="min-h-0 flex-1 bg-[var(--surface)]">
                {narrow ? <StackedWorkspace /> : <SideBySideWorkspace />}
            </main>
        </div>
    );
}

function StackedWorkspace() {
    return (
        <Group orientation="vertical" className="flex h-full">
            <Panel defaultSize="60%" minSize="20%" maxSize="70%">
                <div className="flex h-full flex-col">
                    <RepoExplorer />
                </div>
            </Panel>
            <Separator className={`h-px ${separatorClass}`} />
            <Panel defaultSize="40%" minSize="20%">
                <div className="flex h-full flex-col">
                    <OneFileViewer />
                </div>
            </Panel>
        </Group>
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
            saved = JSON.parse(localStorage.getItem(LAYOUT_STORAGE_KEY) ?? "null");
        } catch {
            // unreadable or unavailable storage: keep the defaults
        }

        if (saved) groupRef.current?.setLayout(saved);
        else if (window.innerWidth <= COMPACT_WIDTH) {
            groupRef.current?.setLayout({ explorer: 35, prompt: 65 });
        }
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
        window.addEventListener(TOGGLE_EXPLORER_EVENT, onToggle);
        return () => window.removeEventListener(TOGGLE_EXPLORER_EVENT, onToggle);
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
                panelRef={explorerRef}
                defaultSize={DEFAULT_EXPLORER_SIZE}
                minSize="240px"
                maxSize="50%"
                collapsible
                collapsedSize="44px"
                onResize={() => setCollapsed(explorerRef.current?.isCollapsed() ?? false)}
            >
                {collapsed ? (
                    <CollapsedExplorer
                        onExpand={() => explorerRef.current && expandExplorer(explorerRef.current)}
                    />
                ) : (
                    <div className="flex h-full flex-col">
                        <RepoExplorer />
                    </div>
                )}
            </Panel>

            {/* double-clicking the divider restores the default sizes */}
            <Separator className={`w-px ${separatorClass}`} />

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
    if (panel.getSize().inPixels < 300) panel.resize(DEFAULT_EXPLORER_SIZE);
}

/** The slim bar left when the file panel is collapsed; it keeps the selection count visible. */
function CollapsedExplorer({ onExpand }: { onExpand: () => void }) {
    const count = useSelectionStore((s) => s.selected.size);

    return (
        <div className="flex h-full flex-col items-center gap-3 bg-[var(--surface-muted)] py-3">
            <button
                onClick={onExpand}
                aria-label="Show the file panel (Ctrl+B)"
                title="Show the file panel (Ctrl+B)"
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
