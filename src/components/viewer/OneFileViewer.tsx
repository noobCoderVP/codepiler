"use client";

import { Fragment, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Group, Panel, Separator } from "react-resizable-panels";
import { AlertTriangle, Check, Copy, KeyRound, ListChecks, Search } from "lucide-react";
import { useRepoStore } from "@/store/repo-store";
import { useSelectionStore } from "@/store/selection-store";
import { useViewerStore } from "@/store/viewer-store";
import { usePromptStore } from "@/store/prompt-store";
import { useUiStore } from "@/store/ui-store";
import { openFileAt, useEditorStore } from "@/store/editor-store";
import { useWorkspaceStorage } from "@/store/workspace-persist";

import ViewerHeader from "./ViewerHeader";
import ViewerTabs from "./ViewerTabs";
import FontSizeControls from "./FontSizeControls";
import ViewerEditor from "./ViewerEditor";
import PromptEditor from "./PromptEditor";
import Composer from "./Composer";
import StatusBar from "./StatusBar";
import EditorGroup, { MonacoGate } from "./EditorGroup";
import QuickOpen from "./QuickOpen";
import FileNameDialog from "@/components/repo/FileNameDialog";
import { useEditorShortcuts } from "./useEditorShortcuts";
import { COPY_PROMPT_EVENT, useExport } from "./useExport";
import { useShortcut } from "@/lib/use-shortcut";
import { findModelPreset } from "./ViewerChips";
import WorkspaceEmptyState from "./WorkspaceEmptyState";
import { formatTokenCount } from "@/lib/token-utils";
import { countTokensBatch } from "@/lib/token-count";
import { showLargestFiles } from "@/components/repo/RepoTree";
import { findSecrets } from "@/lib/detect-secrets";
import { releaseClosedModels, useMonacoStatus } from "@/lib/monaco-setup";
import { GroupId, openPaths } from "@/lib/editor-groups";
import { fileLinks } from "@/lib/prompt-links";
import { NARROW, useMediaQuery } from "@/lib/use-media-query";
import { useModKey } from "@/lib/use-mod-key";

import {
    ViewerFormat,
    assemblePrompt,
    buildDocument,
    buildProjectTree
} from "@/lib/viewer-formatters";

const setPrompt = usePromptStore.setState;

export default function OneFileViewer() {
    const files = useRepoStore((s) => s.files);
    const repoName = useRepoStore((s) => s.repoName);
    const tokenMap = useRepoStore((s) => s.tokenMap);
    // Rebuilding the prompt from a large selection is slow, so the viewer follows the selection
    // in a background render and the tree's checkboxes update at once.
    const selected = useDeferredValue(useSelectionStore((s) => s.selected));
    const ranges = useDeferredValue(useSelectionStore((s) => s.ranges));
    const selectMany = useSelectionStore((s) => s.selectMany);
    const activePath = useViewerStore((s) => s.activePath);
    const activeFile = useEditorStore((s) => s.activeFile);
    const groupCount = useEditorStore((s) => s.groups.length);
    const activeGroup = useEditorStore((s) => s.activeGroup);
    // the Copy button is in the tab bar while the prompt, with its own button, is hidden
    const promptHidden = useEditorStore((s) => s.groups[s.promptGroup]?.activeTab !== null);
    const narrow = useMediaQuery(NARROW);
    const activeTabEdited = useEditorStore((s) => !!activeFile && activeFile in s.originals);
    const hasEdits = useEditorStore((s) => Object.keys(s.originals).length > 0);
    // not deferred: the status bar follows the checkbox at once
    const activeTabInPrompt = useSelectionStore((s) => !!activeFile && s.selected.has(activeFile));
    const monacoStatus = useMonacoStatus();
    const mod = useModKey();

    const format = usePromptStore((s) => s.format);
    const modelName = usePromptStore((s) => s.modelName);
    const promptPrefix = usePromptStore((s) => s.systemPrompt);
    const promptSuffix = usePromptStore((s) => s.task);
    const systemLabel = usePromptStore((s) => s.systemLabel);
    const taskLabel = usePromptStore((s) => s.taskLabel);
    const includeTree = usePromptStore((s) => s.includeTree);
    const modelLimit = findModelPreset(modelName).limit;

    const fontSize = useUiStore((s) => s.fontSize);
    const wordWrap = useUiStore((s) => s.wordWrap);
    const setFontSize = (size: number) => useUiStore.setState({ fontSize: size });
    // null until the first count arrives; later recounts keep showing the previous total
    const [tokens, setTokens] = useState<number | null>(null);
    const [showPromptEditor, setShowPromptEditor] = useState(false);
    const [exportedContent, setExportedContent] = useState<string | null>(null);
    // what Go to file starts with when open: "" for files, ">" for commands; null when closed
    const [quickOpen, setQuickOpen] = useState<string | null>(null);

    const selectedFiles = useMemo(() => {
        return files.filter((file) => selected.has(file.path));
    }, [files, selected]);

    const focusPath =
        activePath && selected.has(activePath) ? activePath : (selectedFiles[0]?.path ?? null);

    // the outline covers every imported file, not just the selected ones
    const tree = useMemo(
        () => (includeTree ? buildProjectTree(files.map((file) => file.path)) : undefined),
        [files, includeTree]
    );

    const document = useMemo(
        () => buildDocument(format, selectedFiles, { tree, ranges }),
        [selectedFiles, format, tree, ranges]
    );

    const prefix = promptPrefix.trim();
    const suffix = promptSuffix.trim();

    const finalContent = useMemo(
        () => assemblePrompt(document.content, promptPrefix, promptSuffix),
        [document.content, promptPrefix, promptSuffix]
    );

    // Copy and download use the selection and files as they are now: right after a click or
    // an edit, the viewer's (deferred) copy may still be catching up.
    const promptFor = (other: ViewerFormat) => {
        const { selected: latest, ranges: latestRanges } = useSelectionStore.getState();
        const latestFiles = useRepoStore.getState().files;
        const current = latest === selected && latestRanges === ranges && latestFiles === files;
        if (current && other === format) return finalContent;

        const chosen = current
            ? selectedFiles
            : latestFiles.filter((file) => latest.has(file.path));
        return assemblePrompt(
            buildDocument(other, chosen, { tree, ranges: latestRanges }).content,
            promptPrefix,
            promptSuffix
        );
    };

    const { copy, download, copyState } = useExport({
        content: () => promptFor(format),
        contentFor: promptFor,
        repoName,
        onExported: (exported) => {
            setExportedContent(exported);
            useUiStore.setState({ hasExportedOnce: true });
        }
    });

    // Re-rendering Monaco on every keystroke in the instructions is costly, so it gets a
    // deferred copy of the prompt.
    const deferredContent = useDeferredValue(finalContent);

    // Each file's code was counted at import, so only the rest of the prompt (file headers,
    // tree, instructions, and the lines of partial files) is counted here: a small text
    // instead of the whole prompt. JSON escapes the code, which changes its count, so there
    // the whole prompt is counted.
    const codeTokens = useMemo(
        () =>
            selectedFiles.reduce(
                (sum, file) => sum + (ranges[file.path] ? 0 : (tokenMap[file.path] ?? 0)),
                0
            ),
        [selectedFiles, tokenMap, ranges]
    );
    const countedText = useMemo(
        () =>
            format === "json"
                ? finalContent
                : assemblePrompt(
                      buildDocument(
                          format,
                          selectedFiles.map((file) =>
                              ranges[file.path] ? file : { ...file, content: "" }
                          ),
                          { tree, ranges }
                      ).content,
                      promptPrefix,
                      promptSuffix
                  ),
        [format, finalContent, selectedFiles, tree, ranges, promptPrefix, promptSuffix]
    );
    const countedExtra = format === "json" ? 0 : codeTokens;

    // Counting runs in a worker; a short pause after the last change avoids recounting
    // on every keystroke.
    useEffect(() => {
        let cancelled = false;
        const timer = window.setTimeout(() => {
            void countTokensBatch([countedText]).then(([count]) => {
                if (!cancelled) setTokens(count + countedExtra);
            });
        }, 150);

        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [countedText, countedExtra]);

    // keys pasted into source files; secret files themselves are skipped at import
    const secrets = useMemo(() => findSecrets(selectedFiles), [selectedFiles]);

    // the line map is relative to the code block, which starts after the system prompt
    const prefixLines = prefix ? prefix.split("\n").length + 1 : 0;
    const activeLine = focusPath ? (document.lineMap[focusPath] ?? 1) + prefixLines : 1;
    const links = useMemo(
        () => fileLinks(document.lineMap, format, prefixLines, ranges),
        [document.lineMap, format, prefixLines, ranges]
    );

    // a file opened from the prompt goes beside it when there are two groups
    const openFromPrompt = (path: string, line: number) => {
        const { groups, promptGroup } = useEditorStore.getState();
        const group = (groups.length > 1 ? 1 - promptGroup : promptGroup) as GroupId;
        openFileAt(path, line, { group });
    };

    const systemPromptLabel = prefix ? (systemLabel ?? "Custom") : null;

    // works from anywhere, including while typing the question; off while the presets dialog
    // is open, since Ctrl+Enter there would copy a prompt the user can't see
    const canCopy = selectedFiles.length > 0 && !showPromptEditor;
    useShortcut("mod+enter", () => void copy(), { allowInInputs: true, enabled: canCopy });

    const copyRef = useRef(copy);
    useEffect(() => {
        copyRef.current = copy;
    });
    useEffect(() => {
        if (!canCopy) return;
        const onCopy = () => void copyRef.current();
        window.addEventListener(COPY_PROMPT_EVENT, onCopy);
        return () => window.removeEventListener(COPY_PROMPT_EVENT, onCopy);
    }, [canCopy]);

    useEditorShortcuts({ onQuickOpen: (text = "") => setQuickOpen(text) });

    // A closed file's model, with its undo history, is let go once no group shows it; after
    // React has moved the editors off it.
    useEffect(() => {
        let timer: number | undefined;
        const unsubscribe = useEditorStore.subscribe((state, prev) => {
            if (state.groups === prev.groups) return;
            window.clearTimeout(timer);
            timer = window.setTimeout(() =>
                releaseClosedModels(openPaths(useEditorStore.getState()))
            );
        });
        return () => {
            unsubscribe();
            window.clearTimeout(timer);
        };
    }, []);

    // edits are kept in browser storage; if saving them failed, leaving would lose them
    const storageFailed = useWorkspaceStorage((s) => s.failed);
    const restoring = useWorkspaceStorage((s) => s.restoring);
    useEffect(() => {
        if (!hasEdits || !storageFailed) return;
        const warn = (event: BeforeUnloadEvent) => event.preventDefault();
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [hasEdits, storageFailed]);

    const exported = exportedContent !== null && exportedContent === finalContent;
    const overBudget = modelLimit !== null && tokens !== null && tokens > modelLimit;

    if (files.length === 0) {
        // blank while the project open before a reload comes back, which takes a moment
        if (restoring) return <div className="h-full" />;
        return <WorkspaceEmptyState />;
    }

    const copyButton = promptHidden && (
        <button
            onClick={() => void copy()}
            disabled={selectedFiles.length === 0}
            title={`Copy the full prompt (${mod}+Enter)`}
            className="btn btn-primary btn-sm"
        >
            {copyState === "copied" ? <Check size={12} /> : <Copy size={12} />}
            {copyState === "copied" ? "Copied!" : "Copy prompt"}
        </button>
    );

    const actions = (
        <>
            <button
                onClick={() => setQuickOpen("")}
                aria-label={`Go to file (${mod}+P)`}
                title={`Go to file (${mod}+P)`}
                className="btn btn-ghost btn-icon h-7 w-7"
            >
                <Search size={14} />
            </button>
            {copyButton}
        </>
    );

    const promptPane = (
        <>
            <ViewerHeader
                repoName={repoName}
                files={selectedFiles.length}
                tokens={tokens}
                modelName={modelName}
                onModelChange={(name) => setPrompt({ modelName: name })}
                systemPromptLabel={systemPromptLabel}
                hasQuestion={!!suffix}
                exported={exported}
                onTogglePromptEditor={() => setShowPromptEditor((v) => !v)}
            />

            {overBudget && (
                <div
                    role="alert"
                    className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] bg-[rgba(239,68,68,0.08)] px-6 py-2 text-xs text-[var(--text-primary)]"
                >
                    <AlertTriangle size={14} className="shrink-0 text-[var(--danger)]" />
                    <span>
                        This prompt is{" "}
                        <strong>{formatTokenCount(tokens! - modelLimit!)} tokens over</strong> the
                        selected model&apos;s context window. Untick some files to make it fit.
                    </span>
                    <button
                        onClick={showLargestFiles}
                        className="font-semibold text-[var(--accent)] hover:underline"
                    >
                        Find the largest files
                    </button>
                </div>
            )}

            {secrets.length > 0 && (
                <div
                    role="alert"
                    className="flex items-start gap-2 border-b border-[var(--border)] bg-[rgba(245,158,11,0.1)] px-6 py-2 text-xs text-[var(--text-primary)]"
                >
                    <KeyRound size={14} className="mt-0.5 shrink-0 text-[var(--warning)]" />
                    <span className="min-w-0">
                        <strong>
                            {secrets.length === 1
                                ? "A selected file looks like it contains a secret"
                                : `${secrets.length} selected files look like they contain secrets`}
                        </strong>
                        : {secrets.map((s) => `${s.path} (${s.kind})`).join(", ")}. Untick{" "}
                        {secrets.length === 1 ? "it" : "them"} or remove the values before you share
                        the prompt.
                    </span>
                </div>
            )}

            {showPromptEditor && (
                <PromptEditor
                    prefix={promptPrefix}
                    suffix={promptSuffix}
                    onPrefixChange={(value) => setPrompt({ systemPrompt: value })}
                    onSuffixChange={(value) => setPrompt({ task: value })}
                    selectedSystem={systemLabel}
                    selectedTask={taskLabel}
                    onSelectedSystemChange={(label) => setPrompt({ systemLabel: label })}
                    onSelectedTaskChange={(label) => setPrompt({ taskLabel: label })}
                    onClose={() => setShowPromptEditor(false)}
                />
            )}

            <ViewerTabs
                value={format}
                onChange={(value) => setPrompt({ format: value })}
                includeTree={includeTree}
                onIncludeTreeChange={(value) => setPrompt({ includeTree: value })}
            />

            <div className="relative min-h-0 flex-1 overflow-hidden">
                {selectedFiles.length > 0 && (
                    // phones have pinch-zoom, and there the control would cover the code
                    <div className="absolute right-5 top-2 z-10 hidden md:block">
                        <FontSizeControls fontSize={fontSize} setFontSize={setFontSize} />
                    </div>
                )}
                {selectedFiles.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
                        <ListChecks className="h-8 w-8 text-[var(--text-secondary)] opacity-70" />
                        <p className="text-sm font-semibold text-[var(--text-primary)]">
                            No files in your prompt yet
                        </p>
                        <p className="max-w-sm text-xs text-[var(--text-secondary)]">
                            Tick files or folders in the left panel. Each one shows its token cost,
                            so you can keep the prompt small.
                        </p>
                        <button
                            onClick={() => selectMany(files.map((f) => f.path))}
                            className="btn btn-secondary"
                        >
                            Select all {files.length} files (
                            {formatTokenCount(
                                files.reduce((sum, f) => sum + (tokenMap[f.path] ?? 0), 0)
                            )}{" "}
                            tokens)
                        </button>
                    </div>
                ) : (
                    <MonacoGate status={monacoStatus}>
                        <ViewerEditor
                            value={deferredContent}
                            format={format}
                            fontSize={fontSize}
                            wordWrap={wordWrap}
                            activeLine={activeLine}
                            links={links}
                            onOpenFile={openFromPrompt}
                        />
                    </MonacoGate>
                )}
            </div>

            <Composer
                question={promptSuffix}
                presetLabel={taskLabel}
                onQuestionChange={(value) =>
                    setPrompt(value.trim() ? { task: value } : { task: value, taskLabel: null })
                }
                onOpenPresets={() => setShowPromptEditor(true)}
                disabled={selectedFiles.length === 0}
                copyState={copyState}
                onCopy={() => void copy()}
                onDownload={download}
            />
        </>
    );

    // phones show only the active group: two editors side by side don't fit
    const shownGroups = narrow
        ? [activeGroup]
        : groupCount === 1
          ? [0 as const]
          : [0 as const, 1 as const];

    return (
        <div className="flex h-full flex-col">
            <Group orientation="horizontal" className="min-h-0 flex-1">
                {shownGroups.map((group, index) => (
                    <Fragment key={group}>
                        {index > 0 && (
                            // double-clicking the divider makes both groups the same width
                            <Separator className="editor-group-separator w-px" />
                        )}
                        <Panel id={`editor-group-${group}`} minSize="20%">
                            <EditorGroup
                                group={group}
                                promptPane={promptPane}
                                promptFiles={selectedFiles.length}
                                // the buttons sit at the right end of the rightmost tab row
                                actions={index === shownGroups.length - 1 ? actions : undefined}
                            />
                        </Panel>
                    </Fragment>
                ))}
            </Group>

            <StatusBar
                filePath={activeFile}
                inPrompt={activeTabInPrompt}
                edited={activeTabEdited}
                files={selectedFiles.length}
                tokens={activeFile ? (tokenMap[activeFile] ?? null) : tokens}
            />

            <FileNameDialog />
            <QuickOpen
                open={quickOpen !== null}
                initialQuery={quickOpen ?? ""}
                onOpenChange={(open) => !open && setQuickOpen(null)}
            />
        </div>
    );
}
