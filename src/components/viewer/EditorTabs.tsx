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
import { FileStack, GitCompareArrows, X } from "lucide-react";
import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuSeparator,
    ContextMenuTrigger
} from "@/components/ui/context-menu";
import { readTabDrag, TAB_DRAG_TYPE, TabDrag, TREE_DRAG_TYPE } from "@/lib/drag-types";
import { GroupId, MAX_GROUPS } from "@/lib/editor-groups";
import { getFileIcon } from "@/lib/file-icons";
import { parseTabId, tabFile, tabLabels, tabPaths } from "@/lib/tabs";
import {
    closeAllTabs,
    closeOtherTabs,
    closeTab,
    closeTabsToRight,
    cycleTabs,
    keepTabOpen,
    moveTabTo,
    moveTabToGroup,
    movePrompt,
    openFile,
    reopenClosedTab,
    showPrompt,
    splitRight,
    useEditorStore
} from "@/store/editor-store";
import { useSelectionStore } from "@/store/selection-store";
import { revealInTree } from "@/components/repo/RepoTree";
import CompareMenuItems from "./CompareMenuItems";
import { copyForPrompt, copyPath } from "./copy-for-prompt";

type Props = {
    group: GroupId;
    /** Files in the prompt, shown on the Prompt tab. */
    promptFiles: number;
    /** Buttons at the right end of the bar. */
    actions?: React.ReactNode;
};

const accepts = (event: DragEvent) =>
    event.dataTransfer.types.includes(TAB_DRAG_TYPE) ||
    event.dataTransfer.types.includes(TREE_DRAG_TYPE);

const startTabDrag = (event: DragEvent, drag: TabDrag) => {
    event.dataTransfer.setData(TAB_DRAG_TYPE, JSON.stringify(drag));
    event.dataTransfer.effectAllowed = "copyMove";
};

/** A group's tab row: the Prompt tab first, if this group has it, then one tab per open file. */
export default function EditorTabs({ group, promptFiles, actions }: Props) {
    const tabs = useEditorStore((s) => s.groups[group]?.tabs ?? NO_PATHS);
    const activeTab = useEditorStore((s) => s.groups[group]?.activeTab ?? null);
    const previewTab = useEditorStore((s) => s.groups[group]?.previewTab ?? null);
    const hasPrompt = useEditorStore((s) => s.promptGroup === group);
    const isActiveGroup = useEditorStore((s) => s.activeGroup === group);
    const groupCount = useEditorStore((s) => s.groups.length);
    const originals = useEditorStore((s) => s.originals);
    const labels = useMemo(() => tabLabels(tabs), [tabs]);
    const promptShown = hasPrompt && activeTab === null;
    const other = (groupCount < MAX_GROUPS ? 1 : 1 - group) as GroupId;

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
            if (event.key === "Home" && hasPrompt) showPrompt();
            else if (tabs.length > 0)
                openFile(event.key === "Home" ? tabs[0] : tabs[tabs.length - 1], { group });
        } else if (event.key === "Delete" && path) {
            event.preventDefault();
            focusActive.current = true;
            closeTab(path, group);
        }
    };

    // something dropped on the left half of a tab goes before it, on the right half after it
    const dropIndex = (event: DragEvent, index: number) => {
        const box = event.currentTarget.getBoundingClientRect();
        return event.clientX < box.left + box.width / 2 ? index : index + 1;
    };

    const onDragOver = (event: DragEvent, at: number) => {
        if (!accepts(event)) return;
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = event.dataTransfer.types.includes(TREE_DRAG_TYPE)
            ? "copy"
            : "move";
        if (drop?.index !== at) setDrop({ index: at });
    };

    const dropAt = (event: DragEvent, at: number) => {
        setDrop(null);
        if (!accepts(event)) return;
        event.preventDefault();
        event.stopPropagation();

        const treePath = event.dataTransfer.getData(TREE_DRAG_TYPE);
        if (treePath) {
            openFile(treePath, { pin: true, group, index: at });
            return;
        }

        const drag = readTabDrag(event.dataTransfer);
        if (!drag) return;
        if (drag.path === null) {
            movePrompt(group);
        } else if (drag.from === group) {
            // the tab leaves its old place first, which shifts later positions left by one
            const from = tabs.indexOf(drag.path);
            moveTabTo(drag.path, from < at ? at - 1 : at, group);
        } else {
            moveTabToGroup(drag.path, drag.from, group, at);
        }
    };

    return (
        <div
            className={`flex h-9 shrink-0 items-stretch border-b border-[var(--border)] bg-[var(--surface-muted)] ${
                groupCount > 1 && isActiveGroup ? "editor-group-active" : ""
            }`}
        >
            <div
                ref={listRef}
                role="tablist"
                aria-label={groupCount > 1 ? `Open files, group ${group + 1}` : "Open files"}
                className="editor-tabs flex min-w-0 flex-1 items-stretch overflow-x-auto overflow-y-hidden"
                // the empty space after the last tab puts a tab at the end
                onDragOver={(event) => onDragOver(event, tabs.length)}
                onDrop={(event) => dropAt(event, tabs.length)}
                onDragLeave={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget as Node)) setDrop(null);
                }}
            >
                {hasPrompt && (
                    <ContextMenu>
                        <ContextMenuTrigger asChild>
                            <button
                                role="tab"
                                aria-selected={promptShown}
                                tabIndex={promptShown ? 0 : -1}
                                onClick={() => showPrompt()}
                                onKeyDown={(event) => onKeyDown(event, null)}
                                draggable
                                onDragStart={(event) =>
                                    startTabDrag(event, { path: null, from: group })
                                }
                                onDragEnd={() => setDrop(null)}
                                // dropping on the Prompt tab moves a tab to the front
                                onDragOver={(event) => onDragOver(event, 0)}
                                onDrop={(event) => dropAt(event, 0)}
                                title="All selected files as one prompt (drag to move it to the other side)"
                                className={`editor-tab relative flex shrink-0 items-center gap-1.5 border-r border-[var(--border)] px-3 text-xs ${
                                    promptShown ? "editor-tab-active font-semibold" : ""
                                }`}
                            >
                                <FileStack size={13} className="shrink-0 text-[var(--accent)]" />
                                Prompt
                                <span className="rounded-full bg-[var(--accent-soft)] px-1.5 text-[10px] font-semibold tabular-nums text-[var(--accent)]">
                                    {promptFiles}
                                </span>
                            </button>
                        </ContextMenuTrigger>
                        <ContextMenuContent>
                            <ContextMenuItem
                                onSelect={() => movePrompt(other)}
                                disabled={groupCount === 1 && tabs.length === 0}
                            >
                                {groupCount === 1 ? "Move to the side" : "Move to the other side"}
                            </ContextMenuItem>
                        </ContextMenuContent>
                    </ContextMenu>
                )}

                {tabs.map((path, index) => (
                    <FileTab
                        key={path}
                        path={path}
                        group={group}
                        groupCount={groupCount}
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
                        onDragOver={(event) => onDragOver(event, dropIndex(event, index))}
                        onDrop={(event) => dropAt(event, dropIndex(event, index))}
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

const NO_PATHS: string[] = [];

type FileTabProps = {
    path: string;
    group: GroupId;
    groupCount: number;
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
    group,
    groupCount,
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
    const other = (1 - group) as GroupId;
    // `path` is the tab's id: a file's path, unless the tab compares files
    const isFile = parseTabId(path).kind === "file";
    const shown = tabPaths(path).join(" ↔ ");

    return (
        <ContextMenu>
            <ContextMenuTrigger asChild>
                <div
                    role="tab"
                    aria-selected={active}
                    tabIndex={active ? 0 : -1}
                    title={`${shown}${temporary ? " (temporary: double-click to keep it open)" : ""}`}
                    draggable
                    onClick={() => openFile(path, { group })}
                    onDoubleClick={() => keepTabOpen(path)}
                    // a middle-click closes, as in editors and browsers; mousedown would start autoscroll
                    onMouseDown={(event) => event.button === 1 && event.preventDefault()}
                    onAuxClick={(event) => {
                        if (event.button === 1) closeTab(path, group);
                    }}
                    onKeyDown={onKeyDown}
                    onDragStart={(event) => startTabDrag(event, { path, from: group })}
                    onDragOver={onDragOver}
                    onDrop={onDrop}
                    onDragEnd={onDragEnd}
                    className={`editor-tab group relative flex max-w-[16rem] shrink-0 cursor-pointer items-center gap-1.5 border-r border-[var(--border)] pl-3 pr-1.5 text-xs ${
                        active ? "editor-tab-active" : ""
                    }`}
                >
                    {dropBefore && <span className="editor-tab-drop left-0" />}
                    {dropAfter && <span className="editor-tab-drop right-0" />}

                    {createElement(isFile ? getFileIcon(name) : GitCompareArrows, {
                        size: 13,
                        className: "shrink-0"
                    })}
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
                            closeTab(path, group);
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
                <ContextMenuItem onSelect={() => closeTab(path, group)} shortcut="Alt+W">
                    Close
                </ContextMenuItem>
                <ContextMenuItem
                    onSelect={() => closeOtherTabs(path, group)}
                    disabled={total === 1}
                >
                    Close others
                </ContextMenuItem>
                <ContextMenuItem
                    onSelect={() => closeTabsToRight(path, group)}
                    disabled={index === total - 1}
                >
                    Close to the right
                </ContextMenuItem>
                <ContextMenuItem onSelect={() => closeAllTabs(group)}>Close all</ContextMenuItem>
                <ContextMenuItem onSelect={() => void reopenClosedTab()} shortcut="Alt+Shift+T">
                    Reopen closed tab
                </ContextMenuItem>
                <ContextMenuSeparator />
                {groupCount < MAX_GROUPS ? (
                    <ContextMenuItem onSelect={() => splitRight(path)} shortcut="Ctrl+\">
                        Split right
                    </ContextMenuItem>
                ) : (
                    <ContextMenuItem onSelect={() => moveTabToGroup(path, group, other)}>
                        Move to the other side
                    </ContextMenuItem>
                )}
                {temporary && (
                    <ContextMenuItem onSelect={() => keepTabOpen(path)}>Keep open</ContextMenuItem>
                )}
                {isFile && (
                    <>
                        <ContextMenuItem onSelect={() => toggle(path)}>
                            {inPrompt ? "Remove from prompt" : "Add to prompt"}
                        </ContextMenuItem>
                        {inPrompt && (
                            <ContextMenuItem onSelect={() => showPrompt(path)}>
                                Show in prompt
                            </ContextMenuItem>
                        )}
                        <ContextMenuSeparator />
                        <CompareMenuItems path={path} />
                        <ContextMenuSeparator />
                        <ContextMenuItem onSelect={() => void copyForPrompt(path)}>
                            Copy file with its path
                        </ContextMenuItem>
                        <ContextMenuItem onSelect={() => void copyPath(path)}>
                            Copy path
                        </ContextMenuItem>
                    </>
                )}
                <ContextMenuItem onSelect={() => revealInTree(tabFile(path) ?? path)}>
                    Show in file tree
                </ContextMenuItem>
            </ContextMenuContent>
        </ContextMenu>
    );
}
