import { RepoFile } from "@/types/repo";
import { encode } from "gpt-tokenizer";

export type ViewerFormat = "text" | "json" | "xml" | "markdown";

export type ViewerDocument = {
    content: string;
    lineMap: Record<string, number>;
};

function escapeXmlAttribute(value: string) {
    return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

export function countTokens(text: string) {
    return encode(text).length;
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

export function buildText(files: RepoFile[]): ViewerDocument {
    const lines: string[] = [];
    const lineMap: Record<string, number> = {};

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

export function buildJSON(files: RepoFile[]): ViewerDocument {
    const lines: string[] = ["{", '  "repository": ['];
    const lineMap: Record<string, number> = {};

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
export function buildXML(files: RepoFile[]): ViewerDocument {
    const lines: string[] = ["<repository>"];
    const lineMap: Record<string, number> = {};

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

export function buildMarkdown(files: RepoFile[]): ViewerDocument {
    const lines: string[] = [];
    const lineMap: Record<string, number> = {};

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
