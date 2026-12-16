import { MODEL_PRESETS } from "@/lib/models";
import { bool, Parsed } from "../args";
import { Io } from "../io";

/** `codepiler models`: the names --model takes, by provider, as in the app's picker. */
export async function modelsCommand({ values }: Parsed, io: Io): Promise<number> {
    const models = MODEL_PRESETS.filter((m) => m.limit !== null);

    if (bool(values, "json")) {
        const list = models.map((m) => ({
            name: m.name,
            size: m.size,
            limit: m.limit,
            provider: m.group
        }));
        io.stdout.write(`${JSON.stringify(list, null, 2)}\n`);
        return 0;
    }

    const width = Math.max(...models.map((m) => m.name.length));
    const providers = [...new Set(models.map((m) => m.group))];
    const sections = providers.map((provider) => {
        const rows = models
            .filter((m) => m.group === provider)
            .map((m) => `  ${m.name.padEnd(width)}  ${m.size}`);
        return `${provider}\n${rows.join("\n")}`;
    });
    io.stdout.write(`${sections.join("\n\n")}\n`);
    return 0;
}
