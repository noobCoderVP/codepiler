import { describe, expect, it } from "vitest";
import { buildMarkdown, buildXML } from "./viewer-formatters";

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
