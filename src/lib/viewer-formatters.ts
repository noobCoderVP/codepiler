import { RepoFile, RepoNode } from "@/types/repo";
import { buildRepoTree } from "./build-tree";

export type ViewerFormat = "text" | "json" | "xml" | "markdown";

export type ViewerDocument = {
    content: string;
    lineMap: Record<string, number>;
};

export type BuildOptions = {
    /** Project structure drawn by buildProjectTree, placed before the files. */
    tree?: string;
};

function escapeXmlAttribute(value: string) {
    return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

/** CDATA can't contain "]]>", so it is split across two sections. */
function cdata(value: string) {
    return `<![CDATA[\n${value.replace(/]]>/g, "]]]]><![CDATA[>")}\n]]>`;
}

/** A fence longer than any backtick run inside the content, so the content can't close it. */
function fenceFor(content: string) {
    const longest = Math.max(0, ...(content.match(/`+/g) ?? []).map((run) => run.length));
    return "`".repeat(Math.max(3, longest + 1));
}

function fileExtension(path: string) {
    const name = path.split("/").pop() ?? "";
    return name.includes(".") ? (name.split(".").pop() ?? "") : "";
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

export function buildText(files: RepoFile[], { tree }: BuildOptions = {}): ViewerDocument {
    const lines: string[] = [];
    const lineMap: Record<string, number> = {};

    if (tree) {
        lines.push("===== PROJECT TREE =====", ...tree.split("\n"), "");
    }

    files.forEach((file, index) => {
        lineMap[file.path] = lines.length + 1;
        lines.push(`===== FILE: ${file.path} =====`);
        lines.push(...file.content.split("\n"));

        if (index < files.length - 1) {
            lines.push("");
        }
    });

    return {
        content: lines.join("\n"),
        lineMap
    };
}

export function buildJSON(files: RepoFile[], { tree }: BuildOptions = {}): ViewerDocument {
    const lines: string[] = ["{"];
    const lineMap: Record<string, number> = {};

    if (tree) lines.push(`  "tree": ${JSON.stringify(tree)},`);
    lines.push('  "repository": [');

    files.forEach((file, index) => {
        lineMap[file.path] = lines.length + 1;
        lines.push("    {");
        lines.push(`      "path": ${JSON.stringify(file.path)},`);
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
export function buildXML(files: RepoFile[], { tree }: BuildOptions = {}): ViewerDocument {
    const lines: string[] = ["<repository>"];
    const lineMap: Record<string, number> = {};

    if (tree) {
        lines.push("  <tree>", ...cdata(tree).split("\n"), "  </tree>");
    }

    files.forEach((file) => {
        lineMap[file.path] = lines.length + 1;
        lines.push(`  <file path="${escapeXmlAttribute(file.path)}">`);
        lines.push(...cdata(file.content).split("\n"));
        lines.push("  </file>");
    });

    lines.push("</repository>");

    return {
        content: lines.join("\n"),
        lineMap
    };
}

export function buildMarkdown(files: RepoFile[], { tree }: BuildOptions = {}): ViewerDocument {
    const lines: string[] = [];
    const lineMap: Record<string, number> = {};

    if (tree) {
        const fence = fenceFor(tree);
        lines.push("## Project tree", "", fence, ...tree.split("\n"), fence, "");
    }

    files.forEach((file, index) => {
        const fence = fenceFor(file.content);

        lineMap[file.path] = lines.length + 1;
        lines.push(`## ${file.path}`);
        lines.push("");
        lines.push(`${fence}${fileExtension(file.path)}`);
        lines.push(...file.content.split("\n"));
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
    options: BuildOptions = {}
): ViewerDocument {
    switch (format) {
        case "json":
            return buildJSON(files, options);
        case "xml":
            return buildXML(files, options);
        case "markdown":
            return buildMarkdown(files, options);
        default:
            return buildText(files, options);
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
