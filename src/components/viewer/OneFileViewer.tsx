"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Eye, KeyRound, ListChecks } from "lucide-react";
import { useRepoStore } from "@/store/repo-store";
import { useSelectionStore } from "@/store/selection-store";
import { useViewerStore } from "@/store/viewer-store";
import { usePromptStore } from "@/store/prompt-store";
import { useUiStore } from "@/store/ui-store";

import ViewerHeader from "./ViewerHeader";
import ViewerTabs from "./ViewerTabs";
import FontSizeControls from "./FontSizeControls";
import ViewerEditor from "./ViewerEditor";
import PromptEditor from "./PromptEditor";
import Composer from "./Composer";
import StatusBar from "./StatusBar";
import { useExport } from "./useExport";
import { useShortcut } from "@/lib/use-shortcut";
import { findModelPreset } from "./ViewerChips";
import WorkspaceEmptyState from "./WorkspaceEmptyState";
import { formatTokenCount } from "@/lib/token-utils";
import { countTokensBatch } from "@/lib/token-count";
import { showLargestFiles } from "@/components/repo/RepoTree";
import { findSecrets } from "@/lib/detect-secrets";
import { getExtension } from "@/lib/paths";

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
    const selectMany = useSelectionStore((s) => s.selectMany);
    const activePath = useViewerStore((s) => s.activePath);
    const previewPath = useViewerStore((s) => s.previewPath);

    const format = usePromptStore((s) => s.format);
    const modelName = usePromptStore((s) => s.modelName);
    const promptPrefix = usePromptStore((s) => s.systemPrompt);
    const promptSuffix = usePromptStore((s) => s.task);
    const systemLabel = usePromptStore((s) => s.systemLabel);
    const taskLabel = usePromptStore((s) => s.taskLabel);
    const includeTree = usePromptStore((s) => s.includeTree);
    const modelLimit = findModelPreset(modelName).limit;

    const fontSize = useUiStore((s) => s.fontSize);
    const setFontSize = (size: number) => useUiStore.setState({ fontSize: size });
    // null until the first count arrives; later recounts keep showing the previous total
    const [tokens, setTokens] = useState<number | null>(null);
    const [showPromptEditor, setShowPromptEditor] = useState(false);
    const [exportedContent, setExportedContent] = useState<string | null>(null);

    const selectedFiles = useMemo(() => {
        return files.filter((file) => selected.has(file.path));
    }, [files, selected]);

    // A file clicked in the tree that isn't part of the prompt is shown on its own.
    const previewFile =
        previewPath && !selected.has(previewPath)
            ? (files.find((file) => file.path === previewPath) ?? null)
            : null;

    const focusPath =
        previewPath && selected.has(previewPath)
            ? previewPath
            : activePath && selected.has(activePath)
              ? activePath
              : (selectedFiles[0]?.path ?? null);

    // the outline covers every imported file, not just the selected ones
    const tree = useMemo(
        () => (includeTree ? buildProjectTree(files.map((file) => file.path)) : undefined),
        [files, includeTree]
    );

    const document = useMemo(
        () => buildDocument(format, selectedFiles, { tree }),
        [selectedFiles, format, tree]
    );

    const prefix = promptPrefix.trim();
    const suffix = promptSuffix.trim();

    const finalContent = useMemo(
        () => assemblePrompt(document.content, promptPrefix, promptSuffix),
        [document.content, promptPrefix, promptSuffix]
    );

    // Copy and download use the selection as it is now: right after a click, the viewer's
    // (deferred) selection may still be catching up.
    const promptFor = (other: ViewerFormat) => {
        const latest = useSelectionStore.getState().selected;
        if (latest === selected && other === format) return finalContent;

        const chosen =
            latest === selected ? selectedFiles : files.filter((file) => latest.has(file.path));
        return assemblePrompt(
            buildDocument(other, chosen, { tree }).content,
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
    // tree, instructions) is counted here: a small text instead of the whole prompt. JSON
    // escapes the code, which changes its count, so there the whole prompt is counted.
    const codeTokens = useMemo(
        () => selectedFiles.reduce((sum, file) => sum + (tokenMap[file.path] ?? 0), 0),
        [selectedFiles, tokenMap]
    );
    const countedText = useMemo(
        () =>
            format === "json"
                ? finalContent
                : assemblePrompt(
                      buildDocument(
                          format,
                          selectedFiles.map((file) => ({ ...file, content: "" })),
                          { tree }
                      ).content,
                      promptPrefix,
                      promptSuffix
                  ),
        [format, finalContent, selectedFiles, tree, promptPrefix, promptSuffix]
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

    const systemPromptLabel = prefix ? (systemLabel ?? "Custom") : null;

    // works from anywhere, including while typing the question; off while the presets dialog
    // is open, since Ctrl+Enter there would copy a prompt the user can't see
    useShortcut("mod+enter", () => void copy(), {
        allowInInputs: true,
        enabled: selectedFiles.length > 0 && !showPromptEditor
    });

    const exported = exportedContent !== null && exportedContent === finalContent;
    const overBudget = modelLimit !== null && tokens !== null && tokens > modelLimit;

    if (files.length === 0) {
        return <WorkspaceEmptyState />;
    }

    return (
        <div className="flex h-full flex-col">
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

            {previewFile && (
                <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] bg-[var(--accent-soft)] px-6 py-2 text-xs text-[var(--text-primary)]">
                    <Eye size={14} className="shrink-0 text-[var(--accent)]" />
                    <span className="min-w-0 truncate">
                        Previewing <strong>{previewFile.path}</strong>. It is not in your prompt.
                    </span>
                    <div className="ml-auto flex gap-2">
                        <button
                            onClick={() => {
                                selectMany([previewFile.path]);
                                useViewerStore.setState({
                                    activePath: previewFile.path,
                                    previewPath: null
                                });
                            }}
                            className="btn btn-primary btn-sm"
                        >
                            Add to prompt
                        </button>
                        <button
                            onClick={() => useViewerStore.setState({ previewPath: null })}
                            className="btn btn-secondary btn-sm"
                        >
                            Back to prompt
                        </button>
                    </div>
                </div>
            )}

            <div className="relative min-h-0 flex-1 overflow-hidden">
                {(previewFile || selectedFiles.length > 0) && (
                    // phones have pinch-zoom, and there the control would cover the code
                    <div className="absolute right-5 top-2 z-10 hidden md:block">
                        <FontSizeControls fontSize={fontSize} setFontSize={setFontSize} />
                    </div>
                )}
                {previewFile ? (
                    <ViewerEditor
                        value={previewFile.content}
                        format="text"
                        language={getLanguageForPath(previewFile.path)}
                        fontSize={fontSize}
                        activeLine={1}
                    />
                ) : selectedFiles.length === 0 ? (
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
                    <ViewerEditor
                        value={deferredContent}
                        format={format}
                        fontSize={fontSize}
                        activeLine={activeLine}
                    />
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

            <StatusBar
                previewPath={previewFile?.path ?? null}
                files={selectedFiles.length}
                tokens={previewFile ? (tokenMap[previewFile.path] ?? null) : tokens}
            />
        </div>
    );
}

const LANGUAGE_BY_EXT: Record<string, string> = {
    ts: "typescript",
    tsx: "typescript",
    js: "javascript",
    jsx: "javascript",
    mjs: "javascript",
    cjs: "javascript",
    json: "json",
    md: "markdown",
    css: "css",
    scss: "scss",
    html: "html",
    xml: "xml",
    py: "python",
    go: "go",
    rs: "rust",
    java: "java",
    kt: "kotlin",
    swift: "swift",
    rb: "ruby",
    php: "php",
    c: "c",
    h: "c",
    cpp: "cpp",
    cs: "csharp",
    sql: "sql",
    sh: "shell",
    yml: "yaml",
    yaml: "yaml"
};

function getLanguageForPath(path: string) {
    return LANGUAGE_BY_EXT[getExtension(path)] ?? "plaintext";
}
