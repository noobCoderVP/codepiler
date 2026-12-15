import { RepoFile } from "@/types/repo";
import { assemblePrompt, buildDocument, LineRange, ViewerFormat } from "./viewer-formatters";

/** How to get the prompt's token total: count `text`, then add `known`. */
export type PromptCount = {
    /** The part of the prompt whose tokens aren't known yet. */
    text: string;
    /** Tokens of the rest, already counted when the files were imported. */
    known: number;
};

type Options = {
    tree?: string;
    ranges: Record<string, LineRange>;
    /** Token counts of whole files, from the import. */
    tokenMap: Record<string, number>;
    systemPrompt: string;
    task: string;
};

/**
 * What to count for the token total of `prompt`, built from `files` in `format`. Each whole
 * file's code was counted at import, so only the rest of the prompt (file headers, tree,
 * instructions, and the lines of partial files) is counted again: a small text instead of the
 * whole prompt. JSON escapes the code, which changes its count, so there the whole prompt is
 * counted.
 */
export function promptCount(
    prompt: string,
    format: ViewerFormat,
    files: RepoFile[],
    { tree, ranges, tokenMap, systemPrompt, task }: Options
): PromptCount {
    if (format === "json") return { text: prompt, known: 0 };

    const known = files.reduce(
        (sum, file) => sum + (ranges[file.path] ? 0 : (tokenMap[file.path] ?? 0)),
        0
    );
    const withoutCode = files.map((file) => (ranges[file.path] ? file : { ...file, content: "" }));
    const text = assemblePrompt(
        buildDocument(format, withoutCode, { tree, ranges }).content,
        systemPrompt,
        task
    );
    return { text, known };
}
