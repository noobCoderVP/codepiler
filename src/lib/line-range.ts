import type { LineRange } from "./viewer-formatters";

type Selection = {
    startLineNumber: number;
    startColumn: number;
    endLineNumber: number;
    endColumn: number;
};

/**
 * The lines a selection covers. A selection that ends at the very start of a line, as when
 * whole lines are selected with the mouse or Shift+Down, doesn't include that line.
 */
export function selectionLines(selection: Selection): LineRange {
    const start = Math.min(selection.startLineNumber, selection.endLineNumber);
    let end = Math.max(selection.startLineNumber, selection.endLineNumber);
    const endsAtLineStart =
        selection.endLineNumber > selection.startLineNumber && selection.endColumn === 1;
    if (endsAtLineStart) end -= 1;
    return { start, end };
}

/** "line 7" or "lines 10–50", for messages and labels. */
export function describeLines({ start, end }: LineRange) {
    return start === end ? `line ${start}` : `lines ${start}–${end}`;
}
