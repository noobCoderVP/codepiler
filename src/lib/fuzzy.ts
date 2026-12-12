export type FuzzyMatch = { score: number; positions: number[] };

const isBoundary = (text: string, index: number) =>
    index === 0 ||
    /[/\\._\-\s]/.test(text[index - 1]) ||
    /[a-z][A-Z]/.test(text.slice(index - 1, index + 1));

/**
 * Matches `query` against `path` as a subsequence, ignoring case and spaces, like an editor's
 * Go to File. Characters in the file name, at the start of a word and next to the previous
 * match score higher. Returns null when the path doesn't contain every query character in order.
 */
export function fuzzyMatch(query: string, path: string): FuzzyMatch | null {
    const needle = query.replace(/\s+/g, "").toLowerCase();
    if (!needle) return { score: 0, positions: [] };

    const haystack = path.toLowerCase();
    const nameStart = path.lastIndexOf("/") + 1;

    // a match inside the file name alone beats one spread over the folders
    const inName = matchFrom(needle, haystack, path, nameStart);
    const anywhere = inName ?? matchFrom(needle, haystack, path, 0);
    if (!anywhere) return null;

    const nameBonus = inName ? 20 : 0;
    // shorter paths first among equal matches
    return {
        score: anywhere.score + nameBonus - path.length * 0.01,
        positions: anywhere.positions
    };
}

function matchFrom(needle: string, haystack: string, path: string, start: number) {
    const positions: number[] = [];
    let score = 0;
    let at = start;

    for (const char of needle) {
        const index = haystack.indexOf(char, at);
        if (index === -1) return null;

        score += 1;
        if (positions.length > 0 && index === positions[positions.length - 1] + 1) score += 5;
        if (isBoundary(path, index)) score += 3;

        positions.push(index);
        at = index + 1;
    }

    return { score, positions };
}
