"use client";

import { useState } from "react";
import { Save, BookOpen, MessageSquarePlus } from "lucide-react";
import ViewerChips from "./ViewerChips";
import ViewerActions from "./ViewerActions";
import WorkflowSteps from "./WorkflowSteps";
import { focusQuestion } from "./QuestionBar";
import SavedSessionsModal from "@/components/repo/SavedSessionsModal";
import { ViewerFormat } from "@/lib/viewer-formatters";
import { RepoFile } from "@/types/repo";

type Props = {
    repoName: string | null;
    files: number;
    tokens: number;
    content: string;
    format: ViewerFormat;
    selectedFiles: RepoFile[];
    selectedPaths: string[];
    modelName: string;
    onModelChange: (name: string) => void;
    /** Name of the system prompt preset, "Custom", or null when there is none. */
    systemPromptLabel: string | null;
    hasQuestion: boolean;
    exported: boolean;
    onExported: () => void;
    onTogglePromptEditor: () => void;
};

const secondaryButton = "btn btn-secondary";

export default function ViewerHeader({
    repoName,
    files,
    tokens,
    content,
    format,
    selectedFiles,
    selectedPaths,
    modelName,
    onModelChange,
    systemPromptLabel,
    hasQuestion,
    exported,
    onExported,
    onTogglePromptEditor
}: Props) {
    const [modal, setModal] = useState<"sessions" | "save" | null>(null);

    const canSave = selectedFiles.length > 0 && !!repoName;

    return (
        <>
            <div className="border-b border-[var(--border)] bg-[var(--surface)] px-6 py-3">
                <div className="mb-3">
                    <WorkflowSteps
                        selectedCount={files}
                        hasQuestion={hasQuestion}
                        exported={exported}
                        onFocusQuestion={focusQuestion}
                    />
                </div>

                <div data-tour="viewer-actions" className="flex flex-wrap items-center gap-2">
                    {/* Size of the prompt and the model budget */}
                    <ViewerChips
                        files={files}
                        tokens={tokens}
                        modelName={modelName}
                        onModelChange={onModelChange}
                    />

                    <div className="h-5 w-px bg-[var(--border)]" />

                    <button
                        data-tour="instructions"
                        onClick={onTogglePromptEditor}
                        title="Set who the AI should be (a system prompt), or pick a task preset"
                        data-active={!!systemPromptLabel}
                        className={
                            systemPromptLabel ? "btn btn-secondary max-w-[16rem]" : secondaryButton
                        }
                    >
                        <MessageSquarePlus size={13} className="shrink-0" />
                        <span className="truncate">
                            {systemPromptLabel ? `System: ${systemPromptLabel}` : "System prompt"}
                        </span>
                    </button>

                    <button
                        onClick={() => setModal("sessions")}
                        title="Open a saved session"
                        className={secondaryButton}
                    >
                        <BookOpen size={13} />
                        Sessions
                    </button>
                    <button
                        onClick={() => setModal("save")}
                        disabled={!canSave}
                        title={
                            canSave ? "Save this file selection for later" : "Select files first"
                        }
                        className={secondaryButton}
                    >
                        <Save size={13} />
                        Save
                    </button>

                    <div className="ml-auto">
                        <ViewerActions
                            content={content}
                            format={format}
                            repoName={repoName}
                            disabled={files === 0}
                            onExported={onExported}
                        />
                    </div>
                </div>
            </div>

            {(modal === "save" || modal === "sessions") && (
                <SavedSessionsModal
                    onClose={() => setModal(null)}
                    pendingSave={
                        modal === "save" && canSave
                            ? {
                                  repoName: repoName!,
                                  files: selectedFiles,
                                  selected: selectedPaths,
                                  totalTokens: tokens
                              }
                            : null
                    }
                />
            )}
        </>
    );
}
