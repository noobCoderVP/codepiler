import { describe, expect, it } from "vitest";
import { promptCount } from "./prompt-tokens";
import { assemblePrompt, buildDocument, buildProjectTree, ViewerFormat } from "./viewer-formatters";

const file = (path: string, content: string) => ({ path, content, size: content.length });

const files = [
    file("app/src/a.ts", "export const a = 1;\nexport const b = 2;\n"),
    file("app/src/b.ts", "import { a } from './a';\nconsole.log(a);"),
    file("app/README.md", "# App\n\nUsage: run it.")
];
const systemPrompt = "You review code.";
const task = "Find bugs.";
const tree = buildProjectTree(files.map((f) => f.path));

/** Treats each character as a token, so counts can be checked against the prompt's length. */
const charCounts = Object.fromEntries(files.map((f) => [f.path, f.content.length]));

function prompt(format: ViewerFormat, ranges = {}) {
    return assemblePrompt(
        buildDocument(format, files, { tree, ranges }).content,
        systemPrompt,
        task
    );
}

describe("promptCount", () => {
    it.each<ViewerFormat>(["text", "xml", "markdown"])(
        "counts in %s format the text around the code, and adds the files' known counts",
        (format) => {
            const whole = prompt(format);
            const { text, known } = promptCount(whole, format, files, {
                tree,
                ranges: {},
                tokenMap: charCounts,
                systemPrompt,
                task
            });

            expect(known).toBe(files.reduce((sum, f) => sum + f.content.length, 0));
            expect(text.length + known).toBe(whole.length);
            expect(text).toContain(systemPrompt);
            expect(text).toContain(task);
            expect(text).toContain(tree);
        }
    );

    it("counts the chosen lines of a partial file, rather than its whole-file count", () => {
        const ranges = { "app/src/a.ts": { start: 2, end: 2 } };
        const whole = prompt("text", ranges);
        const { text, known } = promptCount(whole, "text", files, {
            tree,
            ranges,
            tokenMap: charCounts,
            systemPrompt,
            task
        });

        expect(known).toBe(charCounts["app/src/b.ts"] + charCounts["app/README.md"]);
        expect(text).toContain("export const b = 2;");
        expect(text).not.toContain("export const a = 1;");
        expect(text.length + known).toBe(whole.length);
    });

    it("counts the whole JSON prompt, since escaping changes the code's count", () => {
        const whole = prompt("json");
        expect(
            promptCount(whole, "json", files, {
                tree,
                ranges: {},
                tokenMap: charCounts,
                systemPrompt,
                task
            })
        ).toEqual({ text: whole, known: 0 });
    });

    it("treats files without a count as zero", () => {
        const { known } = promptCount("", "text", files, {
            ranges: {},
            tokenMap: {},
            systemPrompt: "",
            task: ""
        });
        expect(known).toBe(0);
    });
});
