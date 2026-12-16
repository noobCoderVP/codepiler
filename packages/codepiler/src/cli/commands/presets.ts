import { closestPreset, getPreset, PresetKind, SYSTEM_PRESETS, TASK_PRESETS } from "../../presets";
import { bool, Parsed } from "../args";
import { Io, UsageError } from "../io";
import { wrap } from "../output";

type Listed = { slug: string; label: string; description: string };

function section(title: string, presets: Listed[], width: number) {
    const slugWidth = Math.max(...presets.map((p) => p.slug.length));
    const indent = 2 + slugWidth + 2;
    const rows = presets.map(
        (p) =>
            `  ${p.slug.padEnd(slugWidth)}  ${wrap(`${p.label}: ${p.description}`, width, indent)}`
    );
    return `${title}\n${rows.join("\n")}`;
}

/** `codepiler presets`: the list, or one preset's text, so it can be saved and edited. */
export async function presetsCommand({ values, positionals }: Parsed, io: Io): Promise<number> {
    const json = bool(values, "json");
    const [slug] = positionals;

    if (slug) {
        const preset = getPreset(slug);
        if (!preset) {
            const guess = closestPreset(slug);
            throw new UsageError(
                `There's no preset "${slug}".${guess ? ` Did you mean "${guess}"?` : ""} Run "codepiler presets" to list them.`
            );
        }
        io.stdout.write(json ? `${JSON.stringify(preset, null, 2)}\n` : preset.prompt);
        return 0;
    }

    const kinds: PresetKind[] =
        bool(values, "system") === bool(values, "task")
            ? ["system", "task"]
            : bool(values, "system")
              ? ["system"]
              : ["task"];
    const listed = (kind: PresetKind) =>
        (kind === "system" ? SYSTEM_PRESETS : TASK_PRESETS).map(({ slug, label, description }) => ({
            kind,
            slug,
            label,
            description
        }));

    if (json) {
        io.stdout.write(`${JSON.stringify(kinds.flatMap(listed), null, 2)}\n`);
        return 0;
    }
    const width = io.stdout.isTTY && io.stdout.columns ? io.stdout.columns : 80;
    const titles = { system: "System prompts (--system)", task: "Tasks (--task)" };
    io.stdout.write(`${kinds.map((k) => section(titles[k], listed(k), width)).join("\n\n")}\n`);
    return 0;
}
