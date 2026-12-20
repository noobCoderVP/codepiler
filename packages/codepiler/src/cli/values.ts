import { readFile } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { parseTokenAmount } from "@/lib/token-utils";
import { FORMAT_EXTENSIONS } from "@/lib/viewer-formatters";
import { Format, LineRange, PileOptions } from "../options";
import { closestPreset, getPreset, PresetKind } from "../presets";
import { isGitHubSource, isGlob, isZipPath, parsePathArg, toRootRelative } from "../sources";
import { bool, list, Parsed, str } from "./args";
import { Io, UsageError } from "./io";

/** "5000", "5k", "1.5m" or "12,000", for token amounts. */
export function parseAmount(value: string, flag: string): number {
    const amount = parseTokenAmount(value);
    if (amount === null || Number.isNaN(amount)) {
        throw new UsageError(`${flag} needs a number such as 5000, 5k or 1.5m, not "${value}".`);
    }
    return amount;
}

/** "500kb", "1mb" or bytes. KB and MB are 1,000 and 1,000,000, as in the app's 200 KB limit. */
export function parseSize(value: string): number {
    const match = /^(\d+(?:\.\d+)?)\s*(b|k|kb|m|mb)?$/i.exec(value.trim());
    if (!match) {
        throw new UsageError(
            `--max-file-size needs a size such as 500kb, 1mb or 300000, not "${value}".`
        );
    }
    const unit = match[2]?.toLowerCase().charAt(0);
    return Math.round(Number(match[1]) * (unit === "k" ? 1_000 : unit === "m" ? 1_000_000 : 1));
}

function parseDepth(value: string, flag: string): number {
    if (!/^\d+$/.test(value)) throw new UsageError(`${flag} needs a whole number, not "${value}".`);
    return Number(value);
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * A --system or --task value: a preset of that kind by slug, the contents of "@file", or else
 * the text itself. A likely typo of a preset gets a note, since it's then used as text.
 */
export async function readPromptValue(
    value: string,
    kind: PresetKind,
    cwd: string,
    notes: string[]
): Promise<string> {
    const preset = getPreset(value);
    if (preset?.kind === kind) return preset.prompt;
    const flag = kind === "system" ? "--system" : "--task";

    if (value.startsWith("@")) {
        const file = value.slice(1);
        try {
            return await readFile(resolve(cwd, file), "utf8");
        } catch {
            throw new UsageError(`Couldn't read "${file}" for ${flag}.`);
        }
    }

    if (preset) {
        notes.push(
            `Note: "${value}" is a ${preset.kind} preset, so ${flag} uses it as text. Use ${preset.kind === "system" ? "--system" : "--task"} for the preset.`
        );
    } else if (SLUG.test(value)) {
        const guess = closestPreset(value, kind);
        if (guess) {
            notes.push(
                `Note: "${value}" isn't a preset; did you mean "${guess}"? Using it as text.`
            );
        }
    }
    return value;
}

/** The format an --out file's extension names, if any. */
export function formatFromOut(out: string): Format | undefined {
    const ext = out.split(".").pop()?.toLowerCase();
    return (Object.keys(FORMAT_EXTENSIONS) as Format[]).find((f) => FORMAT_EXTENSIONS[f] === ext);
}

/** Paths from stdin: one per line; blank lines and # comments are ignored. */
export function stdinPaths(text: string): string[] {
    return text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith("#"));
}

const csv = (value: string | undefined) =>
    value
        ?.split(",")
        .map((part) => part.trim())
        .filter(Boolean);

/**
 * A path argument as pile() takes it: relative to the project folder, with its line range.
 * Paths are typed relative to the current folder; zips and GitHub links pass as they are.
 */
function toPileArg(arg: string, root: string, cwd: string): string {
    if (isGitHubSource(arg)) return arg;
    if (isZipPath(arg)) return resolve(cwd, arg);
    const { path, range } = parsePathArg(arg);
    const inside = toRootRelative(root, path, cwd) || ".";
    return range ? `${inside}:${range.start}-${range.end}` : inside;
}

/**
 * The --out file as an exclude glob, so a prompt written into the project isn't part of the
 * next one. Empty for a file outside the project, or a name that would be read as a pattern.
 */
function excludeOut(out: string | undefined, root: string, cwd: string): string[] {
    if (!out) return [];
    const inside = relative(root, resolve(cwd, out)).split(sep).join("/");
    return inside.startsWith("../") || isAbsolute(inside) || isGlob(inside) ? [] : [inside];
}

/** The flags as PileOptions: the flag-to-option table of SPEC §4, in one place. */
export async function toPileOptions(
    { values, positionals }: Parsed,
    io: Io
): Promise<{ options: PileOptions; notes: string[] }> {
    const notes: string[] = [];
    const root = resolve(io.cwd, str(values, "root") ?? ".");
    const args = [...positionals];
    if (bool(values, "stdin")) args.push(...stdinPaths(await io.readStdin()));

    const ranges: Record<string, LineRange> = {};
    for (const value of list(values, "lines")) {
        const { path, range } = parsePathArg(value);
        if (!range) throw new UsageError(`--lines needs a path and lines, such as src/a.ts:10-50.`);
        ranges[toRootRelative(root, path, io.cwd)] = range;
    }

    const prompt = async (kind: PresetKind) => {
        const parts = list(values, kind);
        if (parts.length === 0) return undefined;
        const texts = [];
        for (const part of parts) texts.push(await readPromptValue(part, kind, io.cwd, notes));
        return texts.join("\n\n");
    };

    const amount = (name: string) => {
        const value = str(values, name);
        return value === undefined ? undefined : parseAmount(value, `--${name}`);
    };
    const depth = (name: string) => {
        const value = str(values, name);
        return value === undefined ? undefined : parseDepth(value, `--${name}`);
    };
    const out = str(values, "out");
    const grep = str(values, "grep");
    const maxFileSize = str(values, "max-file-size");

    const options: PileOptions = {
        root,
        paths: args.length > 0 ? args.map((arg) => toPileArg(arg, root, io.cwd)) : undefined,
        defaultIgnores: !bool(values, "no-default-ignore"),
        gitignore: !bool(values, "no-gitignore"),
        includeSecretFiles: bool(values, "include-secret-files"),
        maxFileSize: maxFileSize === undefined ? undefined : parseSize(maxFileSize),
        include: list(values, "include"),
        exclude: [...list(values, "exclude"), ...excludeOut(out, root, io.cwd)],
        extensions: csv(str(values, "ext")),
        excludeExtensions: csv(str(values, "exclude-ext")),
        minTokens: amount("min-tokens"),
        maxTokens: amount("max-tokens"),
        grep:
            grep === undefined
                ? undefined
                : {
                      query: grep,
                      regex: bool(values, "regex"),
                      caseSensitive: bool(values, "case-sensitive"),
                      wholeWord: bool(values, "whole-word")
                  },
        ranges,
        deps: depth("deps"),
        dependents: depth("dependents"),
        format:
            (str(values, "format") as Format | undefined) ?? (out ? formatFromOut(out) : undefined),
        tree: bool(values, "tree"),
        system: await prompt("system"),
        task: await prompt("task"),
        rootName: bool(values, "root-name"),
        model: str(values, "model"),
        budget: amount("budget"),
        token: io.env.GITHUB_TOKEN || undefined
    };
    return { options, notes };
}
