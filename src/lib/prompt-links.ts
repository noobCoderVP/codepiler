import type { LineRange, ViewerFormat } from "./viewer-formatters";

/** Where a file sits in the prompt, so a click there can open it. Lines count from 1. */
export type FileLink = {
    path: string;
    /** The line naming the file: its header, or "path" in JSON. */
    header: number;
    /** The prompt line with the file's first line of code; null in JSON, one string per file. */
    code: number | null;
    /** The file line shown first: 1, or where its range starts. */
    firstLine: number;
};

/** Lines between a file's entry and its code: the header, and a blank line and fence in Markdown, CDATA in XML. */
const CODE_OFFSET: Record<ViewerFormat, number | null> = {
    text: 1,
    markdown: 3,
    xml: 2,
    json: null
};

/**
 * The files' places in the prompt, in prompt order, from the document's line map (where each
 * file's entry starts) and the lines of system prompt before the document.
 */
export function fileLinks(
    lineMap: Record<string, number>,
    format: ViewerFormat,
    linesBefore: number,
    ranges: Record<string, LineRange> = {}
): FileLink[] {
    const offset = CODE_OFFSET[format];
    return Object.entries(lineMap)
        .map(([path, line]) => ({
            path,
            header: line + linesBefore + (format === "json" ? 1 : 0),
            code: offset === null ? null : line + linesBefore + offset,
            firstLine: Math.max(1, ranges[path]?.start ?? 1)
        }))
        .sort((a, b) => a.header - b.header);
}

/** The file, and its line, shown at a line of the prompt; null before the first file. */
export function fileAtLine(links: FileLink[], line: number) {
    let found: FileLink | null = null;
    for (const link of links) {
        if (link.header > line) break;
        found = link;
    }
    if (!found) return null;

    const inCode = found.code !== null && line >= found.code;
    return {
        path: found.path,
        line: inCode ? found.firstLine + line - found.code! : found.firstLine
    };
}
