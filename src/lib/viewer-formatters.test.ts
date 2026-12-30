import { describe, expect, it } from "vitest";
import {
    assemblePrompt,
    buildDocument,
    buildJSON,
    buildMarkdown,
    buildProjectTree,
    buildText,
    buildXML,
    sliceLines
} from "./viewer-formatters";

const file = (path: string, content: string) => ({ path, content, size: content.length });

describe("buildMarkdown", () => {
    it("uses a fence longer than any backtick run in the file", () => {
        const readme = file("repo/README.md", "Usage:\n```bash\nnpm i\n```");
        const { content } = buildMarkdown([readme]);

        expect(content).toBe("## repo/README.md\n\n````md\nUsage:\n```bash\nnpm i\n```\n````");
    });

    it.each([
        ["Dockerfile", "dockerfile"],
        ["repo/docker/DOCKERFILE", "dockerfile"],
        ["repo/Makefile", "makefile"],
        ["repo/.gitignore", "ignore"],
        ["repo/Makefile.ts", "ts"],
        ["repo/Dockerfile/README", ""]
    ])("sets the fence language for %s", (path, language) => {
        const { content } = buildMarkdown([file(path, "example")]);
        expect(content.split("\n")[2]).toBe("```" + language);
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

describe("line ranges", () => {
    const code = file("repo/a.ts", "one\ntwo\nthree\nfour\nfive");
    const ranges = { "repo/a.ts": { start: 2, end: 3 } };

    it("puts only the chosen lines in, and says which in each format's header", () => {
        expect(buildDocument("text", [code], { ranges }).content).toBe(
            "===== FILE: repo/a.ts (lines 2-3) =====\ntwo\nthree"
        );
        expect(buildDocument("markdown", [code], { ranges }).content).toBe(
            "## repo/a.ts (lines 2-3)\n\n```ts\ntwo\nthree\n```"
        );
        expect(buildDocument("xml", [code], { ranges }).content).toContain(
            '<file path="repo/a.ts" lines="2-3">\n<![CDATA[\ntwo\nthree\n]]>'
        );
        const json = JSON.parse(buildDocument("json", [code], { ranges }).content);
        expect(json.repository[0]).toEqual({
            path: "repo/a.ts",
            lines: "2-3",
            content: "two\nthree"
        });
    });

    it("leaves files without a range whole", () => {
        const other = file("repo/b.ts", "b");
        expect(buildDocument("text", [other], { ranges }).content).toBe(
            "===== FILE: repo/b.ts =====\nb"
        );
    });

    it("keeps a range within a file that has since become shorter", () => {
        expect(sliceLines("one\ntwo", { start: 2, end: 50 })).toEqual({
            content: "two",
            start: 2,
            end: 2
        });
        expect(sliceLines("one", { start: 9, end: 3 })).toEqual({
            content: "one",
            start: 1,
            end: 1
        });
    });
});

describe("very long files", () => {
    it("builds every format without overflowing the stack", () => {
        const content = "`\n".repeat(200_000);
        const files = [{ path: "app/long.txt", content, size: content.length }];
        for (const format of ["text", "markdown", "xml", "json"] as const) {
            expect(buildDocument(format, files).content.length).toBeGreaterThan(content.length);
        }
    });
});
