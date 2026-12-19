import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ViewerFormat } from "@/lib/viewer-formatters";
import {
    FieldChecks,
    isBoolean,
    isOneOf,
    isString,
    isStringOrNull,
    validFields
} from "@/lib/saved-fields";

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

const promptChecks: FieldChecks<PromptState> = {
    format: isOneOf("text", "json", "xml", "markdown"),
    // a model that is no longer listed falls back to the first preset where it is looked up
    modelName: isString,
    systemPrompt: isString,
    systemLabel: isStringOrNull,
    task: isString,
    taskLabel: isStringOrNull,
    includeTree: isBoolean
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
        {
            name: "codepiler_prompt",
            // Raise the version when a field is renamed or changes type, and convert the
            // older shape in `migrate`: without that, zustand discards what was saved.
            version: 1,
            // version 0 had today's fields; values no longer valid are dropped in `merge`
            migrate: (saved) => saved as PromptState,
            merge: (saved, current) => ({ ...current, ...validFields(saved, promptChecks) })
        }
    )
);

/** Puts back the prompt settings of a saved session, skipping values no longer valid. */
export function restorePrompt(saved: unknown) {
    usePromptStore.setState(validFields(saved, promptChecks));
}
