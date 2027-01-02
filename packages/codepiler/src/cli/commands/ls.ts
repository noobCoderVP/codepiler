import { buildRepoTree } from "@/lib/build-tree";
import { formatTokenCount } from "@/lib/token-utils";
import { folderTokenTotals } from "@/lib/tree-totals";
import { RepoNode } from "@/types/repo";
import { CodepilerError } from "../../errors";
import { pile } from "../../index";
import { PiledFile, Skipped } from "../../options";
import { bool, Parsed } from "../args";
import { Io, UsageError } from "../io";
import { fitText, styleFor } from "../output";
import { toPileOptions } from "../values";

function skippedList(skipped: Skipped[]) {
    const groups = new Map<string, string[]>();
    for (const { path, reason } of skipped)
        groups.set(reason, [...(groups.get(reason) ?? []), path]);
    return [...groups]
        .map(
            ([reason, paths]) =>
                `${reason} (${paths.length})\n${paths.map((p) => `  ${p}`).join("\n")}`
        )
        .join("\n\n");
}

const sorted = (nodes: RepoNode[]) =>
    [...nodes].sort((a, b) =>
        a.type === b.type ? a.name.localeCompare(b.name) : a.type === "folder" ? -1 : 1
    );

/** The chosen files as a tree, with each folder's token total, as in the app's sidebar. */
function tree(files: PiledFile[], byTokens: boolean) {
    const tokens = Object.fromEntries(files.map((f) => [f.path, f.tokens]));
    const nodes = buildRepoTree(files.map((f) => f.path));
    const totals = folderTokenTotals(nodes, tokens);
    const lines: string[] = [];
    const walk = (children: RepoNode[], indent: string) => {
        const ordered = sorted(children);
        if (byTokens) {
            const count = (node: RepoNode) =>
                (node.type === "folder" ? totals.get(node.path) : tokens[node.path]) ?? 0;
            ordered.sort((a, b) =>
                a.type !== b.type
                    ? a.type === "folder"
                        ? -1
                        : 1
                    : count(b) - count(a) || a.name.localeCompare(b.name)
            );
        }
        ordered.forEach((node, index, all) => {
            const last = index === all.length - 1;
            const count = node.type === "folder" ? totals.get(node.path) : tokens[node.path];
            const name = node.type === "folder" ? `${node.name}/` : node.name;
            lines.push(
                `${indent}${last ? "└── " : "├── "}${name}  ${formatTokenCount(count ?? 0)}`
            );
            if (node.children) walk(node.children, `${indent}${last ? "    " : "│   "}`);
        });
    };
    walk(nodes, "");
    return lines.join("\n");
}

function table(files: PiledFile[]) {
    const counts = files.map((f) => formatTokenCount(f.tokens));
    const width = Math.max(...counts.map((c) => c.length));
    return files
        .map((file, i) => {
            const path = file.lines
                ? `${file.path}:${file.lines.start}-${file.lines.end}`
                : file.path;
            const reason = file.reason === "selected" ? "" : `  (${file.reason})`;
            return `${counts[i].padStart(width)}  ${path}${reason}`;
        })
        .join("\n");
}

/** `codepiler ls`: what the prompt would hold, without building it for output. */
export async function lsCommand(parsed: Parsed, io: Io): Promise<number> {
    const { values } = parsed;
    const order = values.sort ?? "path";
    if (order !== "path" && order !== "tokens") {
        throw new UsageError('--sort must be "path" or "tokens".');
    }
    const style = styleFor(io.stdout, io, values);
    const { options, notes } = await toPileOptions(parsed, io);
    for (const note of notes) io.stderr.write(`${note}\n`);

    let result;
    try {
        result = await pile(options);
    } catch (error) {
        // with nothing chosen, the skipped list is exactly what's wanted
        if (bool(values, "skipped") && error instanceof CodepilerError && error.skipped) {
            io.stdout.write(`${skippedList(error.skipped)}\n`);
            io.stderr.write(`codepiler: ${error.message}\n`);
            return 1;
        }
        throw error;
    }

    if (order === "tokens") {
        result.files.sort((a, b) => b.tokens - a.tokens || a.path.localeCompare(b.path));
    }
    if (bool(values, "json")) {
        // JSON leaves out undefined values: everything but the prompt
        io.stdout.write(`${JSON.stringify({ ...result, prompt: undefined }, null, 2)}\n`);
        return 0;
    }
    if (bool(values, "skipped")) {
        io.stdout.write(
            result.skipped.length ? `${skippedList(result.skipped)}\n` : "Nothing was skipped.\n"
        );
        return 0;
    }

    const lines = [
        bool(values, "tree") ? tree(result.files, order === "tokens") : table(result.files),
        ""
    ];
    const count = result.files.length;
    lines.push(
        `${count} ${count === 1 ? "file" : "files"} · ${formatTokenCount(result.tokens)} tokens in the prompt`
    );
    const fit = fitText(result);
    if (fit) lines.push(`${fit.over ? style.red("✖") : style.green("✔")} ${fit.text}`);
    if (result.skipped.length > 0) {
        lines.push(style.dim(`${result.skipped.length} skipped (run with --skipped to see them)`));
    }
    io.stdout.write(`${lines.join("\n")}\n`);
    return 0;
}
