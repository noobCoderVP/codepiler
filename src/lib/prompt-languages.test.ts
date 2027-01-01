import { describe, expect, it } from "vitest";
import { buildPromptLanguages } from "./prompt-languages";
import { buildDocument } from "./viewer-formatters";

describe("prompt language headers", () => {
    const languages = buildPromptLanguages([{ id: "typescript", pattern: ".*\\.ts" }]);
    for (const format of ["text", "xml", "markdown"] as const) {
        it(`recognizes full and selected-line ${format} headers`, () => {
            const file = { path: "src/a.ts", content: "one\ntwo\nthree", size: 13 };
            const definition = languages.find((entry) => entry.id.endsWith(format))!.definition;
            const root = definition.tokenizer!.root as unknown as [RegExp, { nextEmbedded?: string }][];
            const [header] = root[0];
            for (const ranges of [undefined, { "src/a.ts": { start: 2, end: 3 } }]) {
                const doc = buildDocument(format, [file], { ranges });
                const line = doc.content.split("\n")[doc.lineMap[file.path] - 1];
                expect(header.test(line), line).toBe(true);
            }
        });
    }
});
