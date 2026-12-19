import { buildMatcher } from "@/lib/search-core";
import { findModels } from "@/lib/models";
import { MAX_FILE_SIZE } from "@/lib/pre-filter";
import { CodepilerError } from "./errors";

export type Format = "text" | "json" | "xml" | "markdown";

export const FORMATS: Format[] = ["text", "markdown", "xml", "json"];

/** Lines `start` to `end` of a file, counted from 1, both included. */
export type LineRange = { start: number; end: number };

export type GrepOptions = {
    query: string;
    regex?: boolean;
    caseSensitive?: boolean;
    wholeWord?: boolean;
};

/** Which of the files that pass the filters go into the prompt. Paths are without the root. */
export type SelectOptions = {
    include?: string[];
    exclude?: string[];
    extensions?: string[];
    excludeExtensions?: string[];
    minTokens?: number;
    maxTokens?: number;
    grep?: string | GrepOptions;
    ranges?: Record<string, LineRange>;
    deps?: number;
    dependents?: number;
};

export type BuildOptions = {
    /** Default "text", as in the app. */
    format?: Format;
    tree?: boolean;
    /** Literal text; preset text comes from getPreset(). */
    system?: string;
    task?: string;
    /** A model name from MODEL_PRESETS, or a unique part of one. */
    model?: string;
    /** A token limit of your own. Wins over `model`. */
    budget?: number;
};

export type FilterOptions = {
    /** Follow .gitignore files. Default true. */
    gitignore?: boolean;
    /** Skip dependency and build folders, binary and minified files. Default true. */
    defaultIgnores?: boolean;
    /** In bytes. Default 200,000. */
    maxFileSize?: number;
    includeSecretFiles?: boolean;
};

export type PileFilesOptions = SelectOptions &
    BuildOptions &
    Pick<FilterOptions, "defaultIgnores" | "maxFileSize" | "includeSecretFiles"> & {
        /** Start every path with the project folder's name, as the app does. */
        rootName?: boolean;
    };

export type PileOptions = SelectOptions &
    BuildOptions &
    FilterOptions & {
        /** The project folder, a .zip file or a GitHub link. Default: the current folder. */
        root?: string;
        /** Files, folders and globs inside the project, or the zip or GitHub link. Default ["."]. */
        paths?: string[];
        rootName?: boolean;
        /** A GitHub token, for a GitHub source: sent to GitHub's API for its higher limit. */
        token?: string;
        signal?: AbortSignal;
        onProgress?: (done: number, total: number) => void;
    };

export type PiledFile = {
    path: string;
    tokens: number;
    size: number;
    lines?: LineRange;
    reason: "selected" | "dependency" | "dependent";
};

export type SkipReason =
    | "ignored-folder"
    | "binary"
    | "too-large"
    | "secret-file"
    | "gitignore"
    | "filtered";

export type Skipped = { path: string; reason: SkipReason };

export type PileResult = {
    prompt: string;
    format: Format;
    tokens: number;
    files: PiledFile[];
    skipped: Skipped[];
    secrets: { path: string; kind: string }[];
    budget: { name: string; limit: number; over: boolean } | null;
    /** Things worth knowing about the result, e.g. secret files that were included on request. */
    warnings: string[];
};

export const DEFAULT_MAX_FILE_SIZE = MAX_FILE_SIZE;

const isCount = (value: unknown) =>
    typeof value === "number" && Number.isInteger(value) && value >= 0;

function bad(message: string): never {
    throw new CodepilerError("BAD_OPTION", message);
}

export function grepOptions(grep: string | GrepOptions): Required<GrepOptions> {
    const options = typeof grep === "string" ? { query: grep } : grep;
    return {
        query: options.query,
        regex: options.regex ?? false,
        caseSensitive: options.caseSensitive ?? false,
        wholeWord: options.wholeWord ?? false
    };
}

/** Throws BAD_OPTION for options that can't work, so a script with a mistake fails clearly. */
export function checkOptions(options: SelectOptions & BuildOptions & FilterOptions) {
    if (options.format !== undefined && !FORMATS.includes(options.format)) {
        bad(`The format must be one of ${FORMATS.join(", ")}, not "${options.format}".`);
    }
    for (const name of ["deps", "dependents", "minTokens", "maxTokens"] as const) {
        const value = options[name];
        if (value !== undefined && !isCount(value)) {
            bad(`${name} must be a whole number of 0 or more, not ${value}.`);
        }
    }
    for (const name of ["budget", "maxFileSize"] as const) {
        const value = options[name];
        if (value !== undefined && !(typeof value === "number" && value > 0)) {
            bad(`${name} must be a number above 0, not ${value}.`);
        }
    }
    const { minTokens, maxTokens } = options;
    if (minTokens !== undefined && maxTokens !== undefined && minTokens > maxTokens) {
        bad(`The minimum tokens (${minTokens}) is above the maximum (${maxTokens}).`);
    }
    for (const [path, range] of Object.entries(options.ranges ?? {})) {
        const { start, end } = range;
        if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < start) {
            bad(
                `The line range for ${path} must start at 1 or later and not end before it starts.`
            );
        }
    }
    if (options.model !== undefined && options.budget === undefined) resolveModel(options.model);
    if (options.grep !== undefined) {
        const grep = grepOptions(options.grep);
        if (!grep.query) bad("The search text is empty.");
        const matcher = buildMatcher(grep);
        if ("error" in matcher) bad(`The search expression doesn't work: ${matcher.error}`);
    }
}

/** The model a name means. Throws UNKNOWN_MODEL when it means none, or more than one. */
export function resolveModel(name: string): { name: string; limit: number } {
    const matches = findModels(name);
    if (matches.length === 0) {
        throw new CodepilerError(
            "UNKNOWN_MODEL",
            `No model is called "${name}". Run "codepiler models" to see the list.`
        );
    }
    if (matches.length > 1) {
        throw new CodepilerError(
            "UNKNOWN_MODEL",
            `"${name}" matches several models: ${matches.map((m) => m.name).join(", ")}. Give more of the name.`
        );
    }
    // findModels never returns "No limit", the only model without one
    return { name: matches[0].name, limit: matches[0].limit ?? Infinity };
}
