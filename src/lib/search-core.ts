// Text search over the project's files. Pure, so it runs both in the search worker and in tests.

export type SearchOptions = {
    query: string;
    caseSensitive: boolean;
    wholeWord: boolean;
    regex: boolean;
};

export type SearchMatch = {
    /** Line and column of the match, counted from 1. */
    line: number;
    column: number;
    length: number;
    /** The line around the match, trimmed to fit a row, and the match's place in it. */
    preview: string;
    previewStart: number;
    previewLength: number;
};

export type FileMatches = { path: string; matches: SearchMatch[] };

export type SearchResult = {
    files: FileMatches[];
    /** Matches in all, including any past the limits. */
    total: number;
    /** Whether some matches were left out to keep the results short. */
    truncated: boolean;
};

/** No file lists more matches than this, and no search returns more in all. */
export const MAX_PER_FILE = 200;
export const MAX_TOTAL = 5000;

/** Characters shown before a match in its preview, and the most shown in all. */
const PREVIEW_BEFORE = 30;
const PREVIEW_LENGTH = 160;

/** The expression a search looks for, or an error message for a regex that doesn't parse. */
export function buildMatcher(options: SearchOptions): RegExp | { error: string } {
    const source = options.regex
        ? options.query
        : options.query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = options.wholeWord ? `\\b(?:${source})\\b` : source;
    try {
        return new RegExp(pattern, options.caseSensitive ? "gu" : "giu");
    } catch {
        try {
            // without "u", which some patterns written for other engines need
            return new RegExp(pattern, options.caseSensitive ? "g" : "gi");
        } catch (error) {
            return { error: error instanceof Error ? error.message : "Invalid expression" };
        }
    }
}

function preview(line: string, column: number, length: number) {
    const from = Math.max(0, column - 1 - PREVIEW_BEFORE);
    const text = line.slice(from, from + PREVIEW_LENGTH).replace(/\t/g, " ");
    const prefix = from > 0 ? "…" : "";
    return {
        preview: prefix + text.trimEnd(),
        previewStart: column - 1 - from + prefix.length,
        previewLength: Math.min(length, PREVIEW_LENGTH - (column - 1 - from))
    };
}

/** Matches of `matcher` in one file, line by line, at most `limit` of them; and how many in all. */
export function searchText(content: string, matcher: RegExp, limit = MAX_PER_FILE) {
    const matches: SearchMatch[] = [];
    let count = 0;
    const lines = content.split("\n");

    for (let index = 0; index < lines.length; index++) {
        const line = lines[index].endsWith("\r") ? lines[index].slice(0, -1) : lines[index];
        matcher.lastIndex = 0;
        let match: RegExpExecArray | null;
        while ((match = matcher.exec(line))) {
            if (match[0].length === 0) {
                // an empty match, as from "a*", would otherwise find the same place forever;
                // so would a step into the middle of an emoji, which "u" expressions undo
                matcher.lastIndex += (line.codePointAt(matcher.lastIndex) ?? 0) > 0xffff ? 2 : 1;
                continue;
            }
            count++;
            if (matches.length < limit) {
                const column = match.index + 1;
                const shown = preview(line, column, match[0].length);
                matches.push({ line: index + 1, column, length: match[0].length, ...shown });
            }
        }
    }

    return { matches, count };
}

/**
 * A search over `files` in order, keeping within MAX_PER_FILE and MAX_TOTAL, run a few files
 * at a time with `step`, so a newer search can take over between steps.
 */
export function createSearch(files: { path: string; content: string }[], matcher: RegExp) {
    const result: SearchResult = { files: [], total: 0, truncated: false };
    let kept = 0;
    let next = 0;

    /** Searches up to `count` more files. Returns whether every file has been searched. */
    const step = (count: number) => {
        const end = Math.min(files.length, next + count);
        for (; next < end; next++) {
            const file = files[next];
            const { matches, count: found } = searchText(file.content, matcher, MAX_PER_FILE);
            if (found === 0) continue;
            result.total += found;

            const room = MAX_TOTAL - kept;
            if (found > matches.length || matches.length > room) result.truncated = true;
            if (room <= 0) continue;

            const shown = matches.slice(0, room);
            kept += shown.length;
            result.files.push({ path: file.path, matches: shown });
        }
        return next >= files.length;
    };

    return { step, result, searched: () => next };
}

/** Searches every file at once. */
export function searchFiles(files: { path: string; content: string }[], matcher: RegExp) {
    const search = createSearch(files, matcher);
    search.step(files.length);
    return search.result;
}
