import { formatTokenCount } from "@/lib/token-utils";
import { PileResult } from "../options";
import { bool, Values } from "./args";
import { Io, Output } from "./io";

export type Style = { green: Paint; red: Paint; yellow: Paint; dim: Paint };
type Paint = (text: string) => string;

/** Colours for `output`, off when it isn't a terminal, with NO_COLOR, or with --no-color. */
export function styleFor(output: Output, io: Io, values: Values): Style {
    const on = Boolean(output.isTTY) && !io.env.NO_COLOR && !bool(values, "no-color");
    const paint = (code: number) => (text: string) => (on ? `\x1b[${code}m${text}\x1b[0m` : text);
    return { green: paint(32), red: paint(31), yellow: paint(33), dim: paint(2) };
}

/** "fits Claude Opus 5.5 (4%)" or "over Qwen 3.5's 262.1K by 958.0K", or null without a budget. */
export function fitText(result: Pick<PileResult, "tokens" | "budget">) {
    const { budget, tokens } = result;
    if (!budget) return null;
    const limit = formatTokenCount(budget.limit);
    const custom = budget.name === "custom";
    if (budget.over) {
        const owner = custom ? `the budget of ${limit}` : `${budget.name}'s ${limit}`;
        return { over: true, text: `over ${owner} by ${formatTokenCount(tokens - budget.limit)}` };
    }
    const percent = Math.round((tokens / budget.limit) * 100);
    const name = custom ? `the budget of ${limit}` : budget.name;
    return { over: false, text: `fits ${name} (${percent}%)` };
}

const article = (kind: string) => (/^[aeiou]/i.test(kind) ? "an" : "a");

/** The warnings for the result: secrets in the code, and what the readers warned about. */
export function writeWarnings(
    result: Pick<PileResult, "secrets" | "warnings">,
    io: Io,
    style: Style
) {
    for (const { path, kind } of result.secrets) {
        io.stderr.write(
            `${style.yellow("⚠")} ${path} looks like it holds ${article(kind)} ${kind}\n`
        );
    }
    for (const warning of result.warnings) io.stderr.write(`${style.yellow("⚠")} ${warning}\n`);
}

/** Shows "Reading 120 of 840 files…" on a terminal, for projects big enough to wait for. */
export function progressLine(io: Io) {
    let shown = false;
    return {
        onProgress: io.stderr.isTTY
            ? (done: number, total: number) => {
                  if (total <= 500) return;
                  shown = true;
                  io.stderr.write(`\r\x1b[KReading ${done} of ${total} files…`);
              }
            : undefined,
        clear() {
            if (shown) io.stderr.write("\r\x1b[K");
        }
    };
}

/** `text` wrapped to `width`, every line after the first indented by `indent` spaces. */
export function wrap(text: string, width: number, indent: number) {
    const lines: string[] = [];
    let line = "";
    for (const word of text.split(/\s+/)) {
        if (line && line.length + 1 + word.length > width - indent) {
            lines.push(line);
            line = word;
        } else {
            line = line ? `${line} ${word}` : word;
        }
    }
    if (line) lines.push(line);
    return lines.join(`\n${" ".repeat(indent)}`);
}
