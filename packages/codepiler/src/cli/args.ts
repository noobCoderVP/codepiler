import { parseArgs, type ParseArgsConfig } from "node:util";
import { closest } from "../suggest";
import { UsageError } from "./io";

export type Command = "pile" | "ls" | "presets" | "models";

type Options = NonNullable<ParseArgsConfig["options"]>;

const string = { type: "string" } as const;
const strings = { type: "string", multiple: true } as const;
const flag = { type: "boolean" } as const;

const COMMON: Options = { help: { ...flag, short: "h" }, json: flag, "no-color": flag };

// The flags of SPEC §4, by command
const PILE: Options = {
    ...COMMON,
    version: { ...flag, short: "v" },
    root: string,
    stdin: flag,
    "no-default-ignore": flag,
    "max-file-size": string,
    "no-gitignore": flag,
    "include-secret-files": flag,
    include: strings,
    exclude: strings,
    ext: string,
    "exclude-ext": string,
    "min-tokens": string,
    "max-tokens": string,
    grep: string,
    regex: flag,
    "case-sensitive": flag,
    "whole-word": flag,
    deps: string,
    dependents: string,
    lines: strings,
    format: { ...string, short: "f" },
    tree: flag,
    system: { ...strings, short: "s" },
    task: { ...strings, short: "t" },
    "root-name": flag,
    model: { ...string, short: "m" },
    budget: string,
    strict: flag,
    out: { ...string, short: "o" },
    copy: { ...flag, short: "c" },
    quiet: { ...flag, short: "q" }
};

const CONFIG: Record<Command, Options> = {
    pile: PILE,
    ls: { ...PILE, skipped: flag, sort: string },
    presets: { ...COMMON, system: flag, task: flag },
    models: COMMON
};

export type Values = Record<string, string | boolean | string[] | undefined>;

export type Parsed = { command: Command; values: Values; positionals: string[] };

/** Options whose number may be left out: "--deps" alone means "--deps 1". */
const OPTIONAL_NUMBER = ["--deps", "--dependents"];

function withOptionalNumbers(args: string[]) {
    const out: string[] = [];
    for (let i = 0; i < args.length; i++) {
        const arg = args[i];
        if (arg === "--") {
            out.push(...args.slice(i));
            break;
        }
        if (OPTIONAL_NUMBER.includes(arg)) {
            const next = args[i + 1];
            const given = next !== undefined && /^\d+$/.test(next);
            out.push(`${arg}=${given ? next : "1"}`);
            if (given) i++;
        } else {
            out.push(arg);
        }
    }
    return out;
}

function usageError(error: unknown, options: Options): UsageError {
    const message = error instanceof Error ? error.message : String(error);
    const code = (error as { code?: string }).code;
    if (code === "ERR_PARSE_ARGS_UNKNOWN_OPTION") {
        const name = /'([^']+)'/.exec(message)?.[1] ?? "";
        const guess = name.startsWith("--") ? closest(name.slice(2), Object.keys(options)) : null;
        return new UsageError(
            `Unknown option "${name}".${guess ? ` Did you mean "--${guess}"?` : ""}`
        );
    }
    return new UsageError(message);
}

/**
 * The command and its options. The command word comes first; anything else is a path, so a
 * folder named "ls" is still reachable as "./ls".
 */
export function parseCli(argv: string[]): Parsed {
    const first = argv[0];
    const command: Command =
        first === "ls" || first === "presets" || first === "models" ? first : "pile";
    const options = CONFIG[command];
    const args = command === "pile" ? argv : argv.slice(1);
    try {
        const { values, positionals } = parseArgs({
            args: command === "pile" || command === "ls" ? withOptionalNumbers(args) : args,
            options,
            strict: true,
            allowPositionals: true
        });
        return { command, values: values as Values, positionals };
    } catch (error) {
        throw usageError(error, options);
    }
}

export const str = (values: Values, name: string) => {
    const value = values[name];
    return typeof value === "string" ? value : undefined;
};

export const bool = (values: Values, name: string) => values[name] === true;

export const list = (values: Values, name: string) => {
    const value = values[name];
    return Array.isArray(value) ? value : [];
};
