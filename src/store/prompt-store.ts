import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ViewerFormat } from "@/lib/viewer-formatters";

/** How the prompt is built. Kept in this browser so it survives a reload or a new import. */
type PromptState = {
    format: ViewerFormat;
    /** Name of the entry in MODEL_PRESETS whose context window is the budget. */
    modelName: string;
    systemPrompt: string;
    systemLabel: string | null;
    task: string;
    taskLabel: string | null;
    includeTree: boolean;
};

export const usePromptStore = create<PromptState>()(
    persist(
        (): PromptState => ({
            format: "text",
            modelName: "No limit",
            systemPrompt: "",
            systemLabel: null,
            task: "",
            taskLabel: null,
            includeTree: false
        }),
        { name: "codepiler_prompt" }
    )
);
