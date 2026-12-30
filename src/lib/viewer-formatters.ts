import { RepoFile, RepoNode } from "@/types/repo";
import { buildRepoTree } from "./build-tree";
import { getExtension } from "./paths";

export type ViewerFormat = "text" | "json" | "xml" | "markdown";

export type ViewerDocument = {
    content: string;
    lineMap: Record<string, number>;
};

/** Lines `start` to `end` of a file, counted from 1, both included. */
export type LineRange = { start: number; end: number };

export type BuildOptions = {
    /** Project structure drawn by buildProjectTree, placed before the files. */
    tree?: string;
    /** Files of which only these lines are included, by path. */
    ranges?: Record<string, LineRange>;
};

/** What the builders get: each partial file's lines, as "10-50", to show in its header. */
type BuilderOptions = { tree?: string; lines?: Record<string, string> };

/**
 * The lines of `content` in `range`, kept within the file, e.g. after the file was shortened
 * by an edit. Returns the range actually used too.
 */
export function sliceLines(content: string, range: LineRange) {
    const lines = content.split("\n");
    const start = Math.min(Math.max(1, Math.floor(range.start)), lines.length);
    const end = Math.min(Math.max(start, Math.floor(range.end)), lines.length);
    return { content: lines.slice(start - 1, end).join("\n"), start, end };
}

const linesLabel = (lines: Record<string, string> | undefined, path: string) =>
    lines?.[path] ? ` (lines ${lines[path]})` : "";

function escapeXmlAttribute(value: string) {
    return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

/** CDATA can't contain "]]>", so it is split across two sections. */
function cdata(value: string) {
    return `<![CDATA[\n${value.replace(/]]>/g, "]]]]><![CDATA[>")}\n]]>`;
}

/** A fence longer than any backtick run inside the content, so the content can't close it. */
function fenceFor(content: string) {
    const runs = content.match(/`+/g) ?? [];
    const longest = runs.reduce((most, run) => Math.max(most, run.length), 0);
    return "`".repeat(Math.max(3, longest + 1));
}

/** Adds each line of `text`. A loop, as push(...) overflows the stack for very long files. */
function pushLines(lines: string[], text: string) {
    for (const line of text.split("\n")) lines.push(line);
}

/** Draws file paths as an indented tree, folders first. */
export function buildProjectTree(paths: string[]): string {
    const lines: string[] = [];

    const sorted = (nodes: RepoNode[]) =>
        [...nodes].sort((left, right) =>
            left.type === right.type
                ? left.name.localeCompare(right.name)
                : left.type === "folder"
                  ? -1
                  : 1
        );

    const walk = (nodes: RepoNode[], indent: string) => {
        const ordered = sorted(nodes);

        ordered.forEach((node, index) => {
            const last = index === ordered.length - 1;
            const name = node.type === "folder" ? `${node.name}/` : node.name;

            lines.push(`${indent}${last ? "└── " : "├── "}${name}`);
            if (node.children) walk(node.children, `${indent}${last ? "    " : "│   "}`);
        });
    };

    for (const root of sorted(buildRepoTree(paths))) {
        if (root.type === "folder") {
            lines.push(`${root.name}/`);
            walk(root.children ?? [], "");
        } else {
            lines.push(root.name);
        }
    }

    return lines.join("\n");
}

export function buildText(
    files: RepoFile[],
    { tree, lines: ranged }: BuilderOptions = {}
): ViewerDocument {
    const lines: string[] = [];
    const lineMap: Record<string, number> = {};

    if (tree) {
        lines.push("===== PROJECT TREE =====");
        pushLines(lines, tree);
        lines.push("");
    }

    files.forEach((file, index) => {
        lineMap[file.path] = lines.length + 1;
        lines.push(`===== FILE: ${file.path}${linesLabel(ranged, file.path)} =====`);
        pushLines(lines, file.content);

        if (index < files.length - 1) {
            lines.push("");
        }
    });

    return {
        content: lines.join("\n"),
        lineMap
    };
}

export function buildJSON(
    files: RepoFile[],
    { tree, lines: ranged }: BuilderOptions = {}
): ViewerDocument {
    const lines: string[] = ["{"];
    const lineMap: Record<string, number> = {};

    if (tree) lines.push(`  "tree": ${JSON.stringify(tree)},`);
    lines.push('  "repository": [');

    files.forEach((file, index) => {
        lineMap[file.path] = lines.length + 1;
        lines.push("    {");
        lines.push(`      "path": ${JSON.stringify(file.path)},`);
        if (ranged?.[file.path]) lines.push(`      "lines": ${JSON.stringify(ranged[file.path])},`);
        lines.push(`      "content": ${JSON.stringify(file.content)}`);
        lines.push(index === files.length - 1 ? "    }" : "    },");
    });

    lines.push("  ]");
    lines.push("}");

    return {
        content: lines.join("\n"),
        lineMap
    };
}

// File contents are written unindented: indenting them would change the code and cost tokens.
export function buildXML(
    files: RepoFile[],
    { tree, lines: ranged }: BuilderOptions = {}
): ViewerDocument {
    const lines: string[] = ["<repository>"];
    const lineMap: Record<string, number> = {};

    if (tree) {
        lines.push("  <tree>");
        pushLines(lines, cdata(tree));
        lines.push("  </tree>");
    }

    files.forEach((file) => {
        lineMap[file.path] = lines.length + 1;
        const range = ranged?.[file.path] ? ` lines="${ranged[file.path]}"` : "";
        lines.push(`  <file path="${escapeXmlAttribute(file.path)}"${range}>`);
        pushLines(lines, cdata(file.content));
        lines.push("  </file>");
    });

    lines.push("</repository>");

    return {
        content: lines.join("\n"),
        lineMap
    };
}

const MARKDOWN_LANGUAGES = new Map([
    ["dockerfile", "dockerfile"],
    ["makefile", "makefile"],
    [".gitignore", "ignore"]
]);

export function buildMarkdown(
    files: RepoFile[],
    { tree, lines: ranged }: BuilderOptions = {}
): ViewerDocument {
    const lines: string[] = [];
    const lineMap: Record<string, number> = {};

    if (tree) {
        const fence = fenceFor(tree);
        lines.push("## Project tree", "", fence);
        pushLines(lines, tree);
        lines.push(fence, "");
    }

    files.forEach((file, index) => {
        const fence = fenceFor(file.content);

        lineMap[file.path] = lines.length + 1;
        lines.push(`## ${file.path}${linesLabel(ranged, file.path)}`);
        lines.push("");
        const name = file.path.slice(file.path.lastIndexOf("/") + 1).toLowerCase();
        lines.push(`${fence}${MARKDOWN_LANGUAGES.get(name) ?? getExtension(name)}`);
        pushLines(lines, file.content);
        lines.push(fence);

        if (index < files.length - 1) {
            lines.push("");
        }
    });

    return {
        content: lines.join("\n"),
        lineMap
    };
}

export function buildDocument(
    format: ViewerFormat,
    files: RepoFile[],
    { tree, ranges }: BuildOptions = {}
): ViewerDocument {
    // partial files go in with only their chosen lines, and say which in their header
    const lines: Record<string, string> = {};
    const chosen = ranges
        ? files.map((file) => {
              const range = ranges[file.path];
              if (!range) return file;
              const slice = sliceLines(file.content, range);
              lines[file.path] = `${slice.start}-${slice.end}`;
              return { ...file, content: slice.content };
          })
        : files;
    const options = { tree, lines };

    switch (format) {
        case "json":
            return buildJSON(chosen, options);
        case "xml":
            return buildXML(chosen, options);
        case "markdown":
            return buildMarkdown(chosen, options);
        default:
            return buildText(chosen, options);
    }
}

/** The system prompt goes before the code and the task after it, separated by blank lines. */
export function assemblePrompt(code: string, systemPrompt: string, task: string) {
    return [systemPrompt.trim(), code, task.trim()].filter(Boolean).join("\n\n");
}

export const FORMAT_EXTENSIONS: Record<ViewerFormat, string> = {
    text: "txt",
    json: "json",
    xml: "xml",
    markdown: "md"
};
