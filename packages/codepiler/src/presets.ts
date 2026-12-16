import { getPromptPreset, SYSTEM_PRESETS, TASK_PRESETS } from "@/lib/prompt-presets";
import { closest } from "./suggest";

export { SYSTEM_PRESETS, TASK_PRESETS };

export type PresetKind = "system" | "task";

export type Preset = {
    kind: PresetKind;
    slug: string;
    label: string;
    description: string;
    prompt: string;
};

/** The system or task preset with this slug, the same text the app's preset menus insert. */
export function getPreset(slug: string): Preset | null {
    const found = getPromptPreset(slug);
    if (!found) return null;
    const { label, description, prompt } = found.preset;
    return { kind: found.kind, slug, label, description, prompt };
}

/** The slug of the preset closest to `slug`, of one kind or either, if it's a likely typo. */
export function closestPreset(slug: string, kind?: PresetKind): string | null {
    const presets =
        kind === "system"
            ? SYSTEM_PRESETS
            : kind === "task"
              ? TASK_PRESETS
              : [...SYSTEM_PRESETS, ...TASK_PRESETS];
    return closest(
        slug,
        presets.map((preset) => preset.slug)
    );
}
