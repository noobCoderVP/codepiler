import { describe, expect, it } from "vitest";
import { fileAtLine, fileLinks } from "./prompt-links";
import { buildDocument } from "./viewer-formatters";

const file = (path: string, content: string) => ({ path, content, size: content.length });
const files = [file("r/a.ts", "a1\na2\na3"), file("r/b.ts", "b1\nb2")];

/** The prompt line holding `text`, counted from 1. */
const lineOf = (content: string, text: string) => content.split("\n").indexOf(text) + 1;

describe("fileAtLine", () => {
    for (const format of ["text", "markdown", "xml"] as const) {
        it(`maps a line of code back to its file and line in ${format}`, () => {
            const doc = buildDocument(format, files);
            const links = fileLinks(doc.lineMap, format, 0);

            expect(fileAtLine(links, lineOf(doc.content, "a3"))).toEqual({
                path: "r/a.ts",
                line: 3
            });
            expect(fileAtLine(links, lineOf(doc.content, "b1"))).toEqual({
                path: "r/b.ts",
                line: 1
            });
            expect(fileAtLine(links, links[1].header)).toEqual({ path: "r/b.ts", line: 1 });
        });
    }

    it("counts the lines of system prompt before the document", () => {
        const doc = buildDocument("text", files);
        const links = fileLinks(doc.lineMap, "text", 3);
        expect(fileAtLine(links, lineOf(doc.content, "a2") + 3)).toEqual({
            path: "r/a.ts",
            line: 2
        });
        expect(fileAtLine(links, 2)).toBeNull();
    });

    it("starts a partial file at its first chosen line", () => {
        const ranges = { "r/a.ts": { start: 2, end: 3 } };
        const doc = buildDocument("text", files, { ranges });
        const links = fileLinks(doc.lineMap, "text", 0, ranges);
        expect(fileAtLine(links, lineOf(doc.content, "a3"))).toEqual({ path: "r/a.ts", line: 3 });
    });

    it("points at the path line in JSON, and opens files at their top", () => {
        const doc = buildDocument("json", files);
        const links = fileLinks(doc.lineMap, "json", 0);
        expect(doc.content.split("\n")[links[0].header - 1]).toContain('"path": "r/a.ts"');
        expect(fileAtLine(links, links[0].header + 1)).toEqual({ path: "r/a.ts", line: 1 });
    });
});
