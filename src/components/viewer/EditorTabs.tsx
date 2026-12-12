"use client";

import {
    createElement,
    DragEvent,
    KeyboardEvent,
    useEffect,
    useMemo,
    useRef,
    useState
} from "react";
import { FileStack, X } from "lucide-react";
import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuSeparator,
    ContextMenuTrigger
} from "@/components/ui/context-menu";
import { getFileIcon } from "@/lib/file-icons";
import { tabLabels } from "@/lib/tabs";
import {
    closeAllTabs,
    closeOtherTabs,
    closeTab,
    closeTabsToRight,
    cycleTabs,
    keepTabOpen,
    moveTabTo,
    openFile,
    showPrompt,
    useEditorStore
} from "@/store/editor-store";
import { useSelectionStore } from "@/store/selection-store";
import { toast } from "@/store/toast-store";

/** The drag payload type, so only tabs can be dropped on the tab bar. */
const TAB_DRAG_TYPE = "application/x-codepiler-tab";

type Props = {
    /** Files in the prompt, shown on the Prompt tab. */
    promptFiles: number;
    /** Buttons at the right end of the bar. */
    actions?: React.ReactNode;
};

/** The editor's tab row: the Prompt tab, always first, then one tab per open file. */
export default function EditorTabs({ promptFiles, actions }: Props) {
    const tabs = useEditorStore((s) => s.tabs);
    const activeTab = useEditorStore((s) => s.activeTab);
    const previewTab = useEditorStore((s) => s.previewTab);
    const originals = useEditorStore((s) => s.originals);
    const labels = useMemo(() => tabLabels(tabs), [tabs]);

    const listRef = useRef<HTMLDivElement>(null);
    const [drop, setDrop] = useState<{ index: number } | null>(null);
    // set when the keyboard changes tabs, so focus follows the newly active tab
    const focusActive = useRef(false);

    // keep the active tab in view, e.g. after opening a file from the tree
    useEffect(() => {
        const element = listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]');
        element?.scrollIntoView({ block: "nearest", inline: "nearest" });
        if (focusActive.current) {
            element?.focus();
            focusActive.current = false;
        }
    }, [activeTab, tabs]);

    const onKeyDown = (event: KeyboardEvent, path: string | null) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
        if (step) {
            event.preventDefault();
            focusActive.current = true;
            cycleTabs(step);
        } else if (event.key === "Home" || event.key === "End") {
            event.preventDefault();
            focusActive.current = true;
            if (event.key === "Home" || tabs.length === 0) showPrompt();
            else openFile(tabs[tabs.length - 1]);
        } else if (event.key === "Delete" && path) {
            event.preventDefault();
            focusActive.current = true;
            closeTab(path);
        }
    };

    // a tab dropped on the left half of another goes before it, on the right half after it
    const dropIndex = (event: DragEvent, index: number) => {
        const box = event.currentTarget.getBoundingClientRect();
        return event.clientX < box.left + box.width / 2 ? index : index + 1;
    };

    const onDragOver = (event: DragEvent, index: number) => {
        if (!event.dataTransfer.types.includes(TAB_DRAG_TYPE)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        const at = dropIndex(event, index);
        if (drop?.index !== at) setDrop({ index: at });
    };

    const onDrop = (event: DragEvent, index: number) => {
        const path = event.dataTransfer.getData(TAB_DRAG_TYPE);
        setDrop(null);
        if (!path) return;
        event.preventDefault();

        // the tab leaves its old place first, which shifts later positions left by one
        const at = dropIndex(event, index);
        const from = tabs.indexOf(path);
        moveTabTo(path, from < at ? at - 1 : at);
    };

    return (
        <div className="flex h-9 shrink-0 items-stretch border-b border-[var(--border)] bg-[var(--surface-muted)]">
            <div
                ref={listRef}
                role="tablist"
                aria-label="Open files"
                className="editor-tabs flex min-w-0 flex-1 items-stretch overflow-x-auto overflow-y-hidden"
                onDragLeave={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget as Node)) setDrop(null);
                }}
            >
                <button
                    role="tab"
                    aria-selected={activeTab === null}
                    tabIndex={activeTab === null ? 0 : -1}
                    onClick={() => showPrompt()}
                    onKeyDown={(event) => onKeyDown(event, null)}
                    // dropping on the Prompt tab moves a tab to the front
                    onDragOver={(event) => {
                        if (!event.dataTransfer.types.includes(TAB_DRAG_TYPE)) return;
                        event.preventDefault();
                        if (drop?.index !== 0) setDrop({ index: 0 });
                    }}
                    onDrop={(event) => {
                        const path = event.dataTransfer.getData(TAB_DRAG_TYPE);
                        setDrop(null);
                        if (path) moveTabTo(path, 0);
                    }}
                    title="All selected files as one prompt"
                    className={`editor-tab relative flex shrink-0 items-center gap-1.5 border-r border-[var(--border)] px-3 text-xs ${
                        activeTab === null ? "editor-tab-active font-semibold" : ""
                    }`}
                >
                    <FileStack size={13} className="shrink-0 text-[var(--accent)]" />
                    Prompt
                    <span className="rounded-full bg-[var(--accent-soft)] px-1.5 text-[10px] font-semibold tabular-nums text-[var(--accent)]">
                        {promptFiles}
                    </span>
                </button>

                {tabs.map((path, index) => (
                    <FileTab
                        key={path}
                        path={path}
                        index={index}
                        total={tabs.length}
                        name={labels[path]?.name ?? path}
                        detail={labels[path]?.detail ?? ""}
                        active={activeTab === path}
                        temporary={previewTab === path}
                        edited={path in originals}
                        dropBefore={drop?.index === index}
                        dropAfter={drop?.index === index + 1 && index === tabs.length - 1}
                        onKeyDown={(event) => onKeyDown(event, path)}
                        onDragOver={(event) => onDragOver(event, index)}
                        onDrop={(event) => onDrop(event, index)}
                        onDragEnd={() => setDrop(null)}
                    />
                ))}
            </div>

            {actions && (
                <div className="flex shrink-0 items-center gap-1 border-l border-[var(--border)] px-1.5">
                    {actions}
                </div>
            )}
        </div>
    );
}

type FileTabProps = {
    path: string;
    index: number;
    total: number;
    name: string;
    detail: string;
    active: boolean;
    temporary: boolean;
    edited: boolean;
    dropBefore: boolean;
    dropAfter: boolean;
    onKeyDown: (event: KeyboardEvent) => void;
    onDragOver: (event: DragEvent) => void;
    onDrop: (event: DragEvent) => void;
    onDragEnd: () => void;
};

function FileTab({
    path,
    index,
    total,
    name,
    detail,
    active,
    temporary,
    edited,
    dropBefore,
    dropAfter,
    onKeyDown,
    onDragOver,
    onDrop,
    onDragEnd
}: FileTabProps) {
    const inPrompt = useSelectionStore((s) => s.selected.has(path));
    const toggle = useSelectionStore((s) => s.toggle);

    const copyPath = async () => {
        try {
            await navigator.clipboard.writeText(path);
            toast({ key: "copy-path", title: "Path copied", description: path });
        } catch {
            toast({ key: "copy-path", tone: "error", title: "Couldn't copy the path" });
        }
    };

    return (
        <ContextMenu>
            <ContextMenuTrigger asChild>
                <div
                    role="tab"
                    aria-selected={active}
                    tabIndex={active ? 0 : -1}
                    title={`${path}${temporary ? " (temporary: double-click to keep it open)" : ""}`}
                    draggable
                    onClick={() => openFile(path)}
                    onDoubleClick={() => keepTabOpen(path)}
                    // a middle-click closes, as in editors and browsers; mousedown would start autoscroll
                    onMouseDown={(event) => event.button === 1 && event.preventDefault()}
                    onAuxClick={(event) => {
                        if (event.button === 1) closeTab(path);
                    }}
                    onKeyDown={onKeyDown}
                    onDragStart={(event) => {
                        event.dataTransfer.setData(TAB_DRAG_TYPE, path);
                        event.dataTransfer.effectAllowed = "move";
                    }}
                    onDragOver={onDragOver}
                    onDrop={onDrop}
                    onDragEnd={onDragEnd}
                    className={`editor-tab group relative flex max-w-[16rem] shrink-0 cursor-pointer items-center gap-1.5 border-r border-[var(--border)] pl-3 pr-1.5 text-xs ${
                        active ? "editor-tab-active" : ""
                    }`}
                >
                    {dropBefore && <span className="editor-tab-drop left-0" />}
                    {dropAfter && <span className="editor-tab-drop right-0" />}

                    {createElement(getFileIcon(name), { size: 13, className: "shrink-0" })}
                    <span className={`truncate ${temporary ? "italic" : ""}`}>{name}</span>
                    {detail && (
                        <span className="truncate text-[11px] text-[var(--text-secondary)]">
                            {detail}
                        </span>
                    )}

                    <button
                        // the tab itself takes keyboard focus; Delete or Alt+W close it from there
                        tabIndex={-1}
                        aria-label={`Close ${name}${edited ? " (edited)" : ""}`}
                        title={edited ? "Edited · Close (Alt+W)" : "Close (Alt+W)"}
                        onClick={(event) => {
                            event.stopPropagation();
                            closeTab(path);
                        }}
                        className={`relative flex h-5 w-5 shrink-0 items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)] ${
                            active || edited
                                ? ""
                                : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                        }`}
                    >
                        {/* an edited file shows a dot, which turns into the close button on hover */}
                        {edited && (
                            <span className="absolute h-2 w-2 rounded-full bg-[var(--text-secondary)] group-hover:hidden" />
                        )}
                        <X size={13} className={edited ? "hidden group-hover:block" : ""} />
                    </button>
                </div>
            </ContextMenuTrigger>

            <ContextMenuContent>
                <ContextMenuItem onSelect={() => closeTab(path)} shortcut="Alt+W">
                    Close
                </ContextMenuItem>
                <ContextMenuItem onSelect={() => closeOtherTabs(path)} disabled={total === 1}>
                    Close others
                </ContextMenuItem>
                <ContextMenuItem
                    onSelect={() => closeTabsToRight(path)}
                    disabled={index === total - 1}
                >
                    Close to the right
                </ContextMenuItem>
                <ContextMenuItem onSelect={closeAllTabs}>Close all</ContextMenuItem>
                <ContextMenuSeparator />
                {temporary && (
                    <ContextMenuItem onSelect={() => keepTabOpen(path)}>Keep open</ContextMenuItem>
                )}
                <ContextMenuItem onSelect={() => toggle(path)}>
                    {inPrompt ? "Remove from prompt" : "Add to prompt"}
                </ContextMenuItem>
                {inPrompt && (
                    <ContextMenuItem onSelect={() => showPrompt(path)}>
                        Show in prompt
                    </ContextMenuItem>
                )}
                <ContextMenuItem onSelect={() => void copyPath()}>Copy path</ContextMenuItem>
            </ContextMenuContent>
        </ContextMenu>
    );
}
