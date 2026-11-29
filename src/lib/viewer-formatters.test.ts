import { describe, expect, it } from "vitest";
import {
    assemblePrompt,
    buildJSON,
    buildMarkdown,
    buildProjectTree,
    buildText,
    buildXML
} from "./viewer-formatters";

const file = (path: string, content: string) => ({ path, content, size: content.length });

describe("buildMarkdown", () => {
    it("uses a fence longer than any backtick run in the file", () => {
        const readme = file("repo/README.md", "Usage:\n```bash\nnpm i\n```");
        const { content } = buildMarkdown([readme]);

        expect(content).toBe("## repo/README.md\n\n````md\nUsage:\n```bash\nnpm i\n```\n````");
    });

    it("leaves the language empty for files without an extension", () => {
        const { content } = buildMarkdown([file("repo/Makefile", "all:")]);
        expect(content.split("\n")[2]).toBe("```");
    });
});

describe("buildXML", () => {
    it("keeps file contents unindented", () => {
        const { content } = buildXML([file("repo/a.py", "def f():\n    return 1")]);
        expect(content).toContain("<![CDATA[\ndef f():\n    return 1\n]]>");
    });

    it("splits ]]> so it can't end the CDATA section early", () => {
        const { content } = buildXML([file("repo/a.ts", "x[y[0]]>1")]);
        expect(content).toContain("x[y[0]]]]><![CDATA[>1");
        // exactly one real terminator per section: the split one and the closing one
        expect(content.match(/]]>/g)).toHaveLength(2);
    });

    it("escapes the path attribute", () => {
        const { content } = buildXML([file('repo/a"b.ts', "")]);
        expect(content).toContain('path="repo/a&quot;b.ts"');
    });
});

describe("buildJSON", () => {
    it("produces valid JSON with the tree and files", () => {
        const { content } = buildJSON([file("repo/a.ts", 'const s = "x";')], {
            tree: "repo/\n└── a.ts"
        });

        expect(JSON.parse(content)).toEqual({
            tree: "repo/\n└── a.ts",
            repository: [{ path: "repo/a.ts", content: 'const s = "x";' }]
        });
    });
});

describe("line map", () => {
    it("points at each file's header, after the tree", () => {
        const doc = buildText([file("repo/a.ts", "one\ntwo"), file("repo/b.ts", "three")], {
            tree: "repo/\n├── a.ts\n└── b.ts"
        });
        const lines = doc.content.split("\n");

        expect(lines[doc.lineMap["repo/a.ts"] - 1]).toBe("===== FILE: repo/a.ts =====");
        expect(lines[doc.lineMap["repo/b.ts"] - 1]).toBe("===== FILE: repo/b.ts =====");
    });
});

describe("buildProjectTree", () => {
    it("draws folders before files, alphabetically", () => {
        const tree = buildProjectTree([
            "repo/package.json",
            "repo/src/z.ts",
            "repo/src/lib/a.ts",
            "repo/README.md"
        ]);

        expect(tree).toBe(
            [
                "repo/",
                "├── src/",
                "│   ├── lib/",
                "│   │   └── a.ts",
                "│   └── z.ts",
                "├── package.json",
                "└── README.md"
            ].join("\n")
        );
    });
});

describe("assemblePrompt", () => {
    it("joins the parts that are present with blank lines", () => {
        expect(assemblePrompt("CODE", "  You are a reviewer. ", "Find bugs.")).toBe(
            "You are a reviewer.\n\nCODE\n\nFind bugs."
        );
        expect(assemblePrompt("CODE", " ", "")).toBe("CODE");
    });
});
