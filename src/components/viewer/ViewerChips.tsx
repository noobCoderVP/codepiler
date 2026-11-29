"use client";

import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectSeparator,
    SelectTrigger,
    SelectValue
} from "@/components/ui/select";

type ModelPreset = { name: string; size: string; limit: number | null; group: string };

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

const GROUPS = ["General", "Anthropic", "OpenAI", "Google", "Open weights"];

const presetLabel = (m: ModelPreset) => (m.size ? `${m.name} · ${m.size}` : m.name);

/** The preset with this name, or "No limit" for an unknown name (e.g. a model since removed). */
export function findModelPreset(name: string) {
    return MODEL_PRESETS.find((m) => m.name === name) ?? MODEL_PRESETS[0];
}

type Props = {
    files: number;
    /** null while the first count is still running */
    tokens: number | null;
    // Many models share a context size, so the selection is tracked by model name, not by limit.
    modelName: string;
    onModelChange: (name: string) => void;
};

export default function ViewerChips({ files, tokens, modelName, onModelChange }: Props) {
    const selected = findModelPreset(modelName);
    const modelLimit = selected.limit;

    const pct = modelLimit && tokens !== null ? Math.min((tokens / modelLimit) * 100, 100) : null;
    const barColor =
        pct === null
            ? ""
            : pct >= 90
              ? "bg-[var(--danger)]"
              : pct >= 70
                ? "bg-[var(--warning)]"
                : "bg-[var(--success)]";

    return (
        <div className="flex items-center gap-2">
            <div className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1 text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                {files} {files === 1 ? "file" : "files"}
            </div>

            {/* token total, with the share of the model's context window as a bar along the bottom */}
            <div
                title="Estimated with OpenAI's o200k_base tokenizer. Claude, Gemini and other models count tokens differently, so their totals will vary."
                className="relative overflow-hidden whitespace-nowrap rounded-full border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold tabular-nums text-[var(--text-primary)]"
            >
                ≈ {tokens === null ? "…" : tokens.toLocaleString()}
                {modelLimit && selected.size ? ` / ${selected.size}` : ""} tokens
                {pct !== null && (
                    <span
                        aria-hidden
                        className="absolute inset-x-0 bottom-0 h-[3px] bg-[var(--border)]"
                    >
                        <span
                            className={`block h-full transition-all duration-300 ${barColor}`}
                            style={{ width: `${pct}%` }}
                        />
                    </span>
                )}
            </div>

            {/* Model selector */}
            <Select value={selected.name} onValueChange={onModelChange}>
                <SelectTrigger
                    className="min-w-[10rem]"
                    title="Model whose context window is your token budget"
                >
                    <SelectValue>{presetLabel(selected)}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                    {GROUPS.map((group, gi) => {
                        const items = MODEL_PRESETS.filter((m) => m.group === group);
                        return (
                            <SelectGroup key={group}>
                                {gi > 0 && <SelectSeparator />}
                                <SelectLabel>{group}</SelectLabel>
                                {items.map((m) => (
                                    <SelectItem key={m.name} value={m.name}>
                                        {presetLabel(m)}
                                    </SelectItem>
                                ))}
                            </SelectGroup>
                        );
                    })}
                </SelectContent>
            </Select>
        </div>
    );
}
