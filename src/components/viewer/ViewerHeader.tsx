"use client";

import { useState } from "react";
import { BookOpen, ChevronDown, UserCog } from "lucide-react";
import ViewerChips from "./ViewerChips";
import WorkflowSteps from "./WorkflowSteps";
import { focusQuestion } from "./Composer";
import SavedSessionsModal from "@/components/repo/SavedSessionsModal";
import { useUiStore } from "@/store/ui-store";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { RepoFile } from "@/types/repo";

type Props = {
    repoName: string | null;
    files: number;
    /** null while the first count is still running */
    tokens: number | null;
    selectedFiles: RepoFile[];
    selectedPaths: string[];
    modelName: string;
    onModelChange: (name: string) => void;
    /** Name of the system prompt preset, "Custom", or null when there is none. */
    systemPromptLabel: string | null;
    hasQuestion: boolean;
    exported: boolean;
    onTogglePromptEditor: () => void;
};

/** One row: what the prompt costs on the left, prompt settings on the right. */
export default function ViewerHeader({
    repoName,
    files,
    tokens,
    selectedFiles,
    selectedPaths,
    modelName,
    onModelChange,
    systemPromptLabel,
    hasQuestion,
    exported,
    onTogglePromptEditor
}: Props) {
    const [modal, setModal] = useState<"sessions" | "save" | null>(null);
    // Read once: after someone's first export the steps bar stays hidden on later visits,
    // but it doesn't vanish the moment they finish it, so they still see "Done!".
    const [showSteps] = useState(() => !useUiStore.getState().hasExportedOnce);

    const canSave = selectedFiles.length > 0 && !!repoName;

    return (
        <>
            <div className="border-b border-[var(--border)] bg-[var(--surface)]">
                {showSteps && (
                    <div className="hidden px-4 pt-2.5 md:block">
                        <WorkflowSteps
                            selectedCount={files}
                            hasQuestion={hasQuestion}
                            exported={exported}
                            onFocusQuestion={focusQuestion}
                        />
                    </div>
                )}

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
                                  totalTokens: tokens ?? 0
                              }
                            : null
                    }
                />
            )}
        </>
    );
}
