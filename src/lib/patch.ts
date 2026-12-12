import { FileChange } from "./workspace-changes";

/** Lines of context around each change, as git uses. */
const CONTEXT = 3;

/**
 * Past this many differences a changed stretch is shown as all of it removed and all of it
 * added: still a correct patch, without the time and memory of finding the shortest one.
 */
const MAX_EDIT_DISTANCE = 2000;

type Op = "=" | "-" | "+";

/** A file's lines, each with its line ending ("\n" or "\r\n") unless it is the unended last. */
export function splitLines(text: string): string[] {
    if (text === "") return [];
    const lines = text.split("\n").map((line) => `${line}\n`);
    const last = lines.length - 1;
    lines[last] = lines[last].slice(0, -1);
    if (lines[last] === "") lines.pop();
    return lines;
}

/** The shortest edit script from `a` to `b` (Myers), or null past `limit` differences. */
function shortestEdit(a: string[], b: string[], limit: number): Op[] | null {
    const n = a.length;
    const m = b.length;
    const offset = n + m + 1;
    const v = new Int32Array(2 * offset + 1);
    // v as it was before each step d, for k from -d-1 to d+1
    const trace: Int32Array[] = [];

    for (let d = 0; d <= n + m; d++) {
        if (d > limit) return null;
        trace.push(v.slice(offset - d - 1, offset + d + 2));
        for (let k = -d; k <= d; k += 2) {
            let x =
                k === -d || (k !== d && v[offset + k - 1] < v[offset + k + 1])
                    ? v[offset + k + 1]
                    : v[offset + k - 1] + 1;
            let y = x - k;
            while (x < n && y < m && a[x] === b[y]) {
                x++;
                y++;
            }
            v[offset + k] = x;
            if (x >= n && y >= m) return backtrack(trace, n, m);
        }
    }
    return null;
}

function backtrack(trace: Int32Array[], n: number, m: number): Op[] {
    const ops: Op[] = [];
    let x = n;
    let y = m;
    for (let d = trace.length - 1; d >= 0; d--) {
        const at = (k: number) => trace[d][k + d + 1];
        const k = x - y;
        const prevK = k === -d || (k !== d && at(k - 1) < at(k + 1)) ? k + 1 : k - 1;
        const prevX = at(prevK);
        const prevY = prevX - prevK;
        while (x > prevX && y > prevY) {
            ops.push("=");
            x--;
            y--;
        }
        if (d > 0) {
            ops.push(x === prevX ? "+" : "-");
            x = prevX;
            y = prevY;
        }
    }
    return ops.reverse();
}

/** An edit script from `a` to `b`, line by line. */
export function diffLines(a: string[], b: string[]): Op[] {
    // lines the same at both ends need no searching
    let start = 0;
    while (start < a.length && start < b.length && a[start] === b[start]) start++;
    let end = 0;
    while (
        end < a.length - start &&
        end < b.length - start &&
        a[a.length - 1 - end] === b[b.length - 1 - end]
    ) {
        end++;
    }

    const midA = a.slice(start, a.length - end);
    const midB = b.slice(start, b.length - end);
    const middle = shortestEdit(midA, midB, MAX_EDIT_DISTANCE) ?? [
        ...midA.map((): Op => "-"),
        ...midB.map((): Op => "+")
    ];
    return [...Array<Op>(start).fill("="), ...middle, ...Array<Op>(end).fill("=")];
}

/** A line of a hunk: its mark, and a note when the file has no line ending after it. */
function hunkLine(mark: string, line: string) {
    return line.endsWith("\n")
        ? `${mark}${line}`
        : `${mark}${line}\n\\ No newline at end of file\n`;
}

/** Unified-diff hunks turning `before` into `after`. */
export function hunks(before: string, after: string): string {
    const a = splitLines(before);
    const b = splitLines(after);
    const ops = diffLines(a, b);

    // the line numbers in a and b where each op starts
    const aAt: number[] = [];
    const bAt: number[] = [];
    let i = 0;
    let j = 0;
    for (const op of ops) {
        aAt.push(i);
        bAt.push(j);
        if (op !== "+") i++;
        if (op !== "-") j++;
    }

    let out = "";
    let index = 0;
    while (index < ops.length) {
        while (index < ops.length && ops[index] === "=") index++;
        if (index === ops.length) break;

        // a hunk runs from a little before this change to a little after the last change
        // that is close enough to it to share context
        const first = Math.max(0, index - CONTEXT);
        let last = index;
        for (let k = index; k < ops.length; k++) {
            if (ops[k] !== "=") last = k;
            else if (k - last > 2 * CONTEXT) break;
        }
        const stop = Math.min(ops.length, last + CONTEXT + 1);

        let aCount = 0;
        let bCount = 0;
        let body = "";
        for (let k = first; k < stop; k++) {
            const op = ops[k];
            if (op === "=") body += hunkLine(" ", a[aAt[k]]);
            else if (op === "-") body += hunkLine("-", a[aAt[k]]);
            else body += hunkLine("+", b[bAt[k]]);
            if (op !== "+") aCount++;
            if (op !== "-") bCount++;
        }
        // an empty side is numbered by the line before it
        const aStart = aCount === 0 ? aAt[first] : aAt[first] + 1;
        const bStart = bCount === 0 ? bAt[first] : bAt[first] + 1;
        out += `@@ -${aStart},${aCount} +${bStart},${bCount} @@\n${body}`;
        index = stop;
    }
    return out;
}

/**
 * A patch of `changes` that `git apply` takes from the project's folder: paths lose `root`
 * (the project's own folder name) and get git's a/ and b/ prefixes.
 */
export function buildPatch(changes: FileChange[], root: string): string {
    const strip = (path: string) =>
        root && path.startsWith(`${root}/`) ? path.slice(root.length + 1) : path;

    return changes
        .map((change) => {
            const path = strip(change.path);
            const head = `diff --git a/${path} b/${path}\n`;
            if (change.type === "add") {
                const body = hunks("", change.after);
                return `${head}new file mode 100644\n${body && `--- /dev/null\n+++ b/${path}\n${body}`}`;
            }
            if (change.type === "delete") {
                const body = hunks(change.before, "");
                return `${head}deleted file mode 100644\n${body && `--- a/${path}\n+++ /dev/null\n${body}`}`;
            }
            const body = hunks(change.before, change.after);
            return body ? `${head}--- a/${path}\n+++ b/${path}\n${body}` : "";
        })
        .join("");
}
