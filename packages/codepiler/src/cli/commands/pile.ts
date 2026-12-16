import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { formatTokenCount } from "@/lib/token-utils";
import { pile } from "../../index";
import { bool, Parsed, str } from "../args";
import { Io } from "../io";
import { fitText, progressLine, styleFor, writeWarnings } from "../output";
import { toPileOptions } from "../values";

/** The default command: builds the prompt and writes it to stdout, a file or the clipboard. */
export async function pileCommand(parsed: Parsed, io: Io): Promise<number> {
    const { values } = parsed;
    const style = styleFor(io.stderr, io, values);
    const { options, notes } = await toPileOptions(parsed, io);
    for (const note of notes) io.stderr.write(`${note}\n`);

    const progress = progressLine(io);
    let result;
    try {
        result = await pile({ ...options, onProgress: progress.onProgress });
    } finally {
        progress.clear();
    }

    const json = bool(values, "json");
    const content = json ? `${JSON.stringify(result, null, 2)}\n` : result.prompt;
    const out = str(values, "out");
    const copy = bool(values, "copy");

    if (out) {
        const file = resolve(io.cwd, out);
        await mkdir(dirname(file), { recursive: true });
        await writeFile(file, content);
    }
    let copied = false;
    if (copy) {
        try {
            await io.copy(content);
            copied = true;
        } catch (error) {
            io.stderr.write(`${style.yellow("⚠")} ${(error as Error).message}\n`);
        }
    }
    // exactly the prompt, so "codepiler . > a.txt" has the bytes the app's Copy button gives
    if (!out && !copy) io.stdout.write(content);

    writeWarnings(result, io, style);

    if (!bool(values, "quiet")) {
        const fit = fitText(result);
        const parts = [
            `${result.files.length} ${result.files.length === 1 ? "file" : "files"}`,
            `${formatTokenCount(result.tokens)} tokens`,
            result.format,
            ...(fit ? [fit.text] : [])
        ];
        const where = [out && `→ ${out}`, copied && "→ clipboard"].filter(Boolean).join(" ");
        const mark = fit?.over ? style.red("✖") : style.green("✔");
        io.stderr.write(`${mark} ${parts.join(" · ")}${where ? ` ${where}` : ""}\n`);
    }

    if (copy && !copied && !out) return 1;
    if (bool(values, "strict") && (result.secrets.length > 0 || result.budget?.over)) return 2;
    return 0;
}
