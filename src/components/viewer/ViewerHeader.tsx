"use client";

import { useState } from "react";
import { BookOpen, ChevronDown, UserCog } from "lucide-react";
import ViewerChips from "./ViewerChips";
import ViewerActions from "./ViewerActions";
import WorkflowSteps from "./WorkflowSteps";
import { focusQuestion } from "./QuestionBar";
import SavedSessionsModal from "@/components/repo/SavedSessionsModal";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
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

/** One row: what the prompt costs on the left, prompt settings on the right. */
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
            <div className="border-b border-[var(--border)] bg-[var(--surface)]">
                <div className="px-4 pt-2.5">
                    <WorkflowSteps
                        selectedCount={files}
                        hasQuestion={hasQuestion}
                        exported={exported}
                        onFocusQuestion={focusQuestion}
                    />
                </div>

                <div
                    data-tour="viewer-actions"
                    className="flex min-h-11 flex-wrap items-center gap-2 px-4 py-1.5"
                >
                    <ViewerChips
                        files={files}
                        tokens={tokens}
                        modelName={modelName}
                        onModelChange={onModelChange}
                    />

                    <div className="ml-auto flex items-center gap-2">
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <button className="btn btn-secondary">
                                    <BookOpen size={13} />
                                    Sessions
                                    <ChevronDown size={12} className="opacity-60" />
                                </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuItem onSelect={() => setModal("sessions")}>
                                    Open a saved session…
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    onSelect={() => setModal("save")}
                                    disabled={!canSave}
                                >
                                    Save this selection…
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>

                        <button
                            data-tour="instructions"
                            onClick={onTogglePromptEditor}
                            title="Set who the AI should be (a system prompt), or pick a task preset"
                            data-active={!!systemPromptLabel}
                            className="btn btn-secondary max-w-[14rem]"
                        >
                            <UserCog size={13} className="shrink-0" />
                            <span className="truncate">
                                {systemPromptLabel
                                    ? `System: ${systemPromptLabel}`
                                    : "System prompt"}
                            </span>
                        </button>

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
