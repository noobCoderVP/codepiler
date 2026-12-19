export type ModelPreset = { name: string; size: string; limit: number | null; group: string };

// Context windows (input + output) from each provider's docs, checked November 2026.
export const MODEL_PRESETS: ModelPreset[] = [
    { name: "No limit", size: "", limit: null, group: "General" },
    // Anthropic
    { name: "Claude Fable 5.2", size: "1M", limit: 1_000_000, group: "Anthropic" },
    { name: "Claude Opus 5.5", size: "1M", limit: 1_000_000, group: "Anthropic" },
    { name: "Claude Sonnet 5.5", size: "1M", limit: 1_000_000, group: "Anthropic" },
    { name: "Claude Haiku 5.5", size: "1M", limit: 1_000_000, group: "Anthropic" },
    // OpenAI
    { name: "GPT-6.2 Astra", size: "1.05M", limit: 1_050_000, group: "OpenAI" },
    { name: "GPT-6.2 Sol", size: "1.05M", limit: 1_050_000, group: "OpenAI" },
    { name: "GPT-6.1 Terra", size: "1.05M", limit: 1_050_000, group: "OpenAI" },
    { name: "GPT-6 Luna", size: "1.05M", limit: 1_050_000, group: "OpenAI" },
    // Google
    { name: "Gemini 4 Neon", size: "1M", limit: 1_048_576, group: "Google" },
    { name: "Gemini 4 Hydrogen", size: "1M", limit: 1_048_576, group: "Google" },
    { name: "Gemini 4 Carbon", size: "1M", limit: 1_048_576, group: "Google" },
    { name: "Gemini 4 Argon", size: "1M", limit: 1_048_576, group: "Google" },
    // Open weights
    { name: "DeepSeek V4 Pro", size: "1M", limit: 1_000_000, group: "Open weights" },
    { name: "DeepSeek V4.1 Flash", size: "1M", limit: 1_000_000, group: "Open weights" },
    { name: "GLM 5.3", size: "1M", limit: 1_000_000, group: "Open weights" },
    { name: "Llama 4 Scout", size: "10M", limit: 10_000_000, group: "Open weights" },
    { name: "Llama 4 Maverick", size: "1M", limit: 1_000_000, group: "Open weights" },
    { name: "Qwen 3.5", size: "262K", limit: 262_144, group: "Open weights" }
];

/** The preset with this name, or "No limit" for an unknown name (e.g. a model since removed). */
export function findModelPreset(name: string) {
    return MODEL_PRESETS.find((m) => m.name === name) ?? MODEL_PRESETS[0];
}

/**
 * The models a typed name means, ignoring case: the one with exactly that name, or else every
 * model whose name contains it, so "opus" is enough. "No limit" is never one of them.
 */
export function findModels(query: string): ModelPreset[] {
    const wanted = query.trim().toLowerCase();
    const models = MODEL_PRESETS.filter((m) => m.limit !== null);
    if (!wanted) return [];
    const exact = models.find((m) => m.name.toLowerCase() === wanted);
    return exact ? [exact] : models.filter((m) => m.name.toLowerCase().includes(wanted));
}
