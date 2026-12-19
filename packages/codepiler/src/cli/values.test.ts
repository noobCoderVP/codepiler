import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getPreset } from "../presets";
import { formatFromOut, parseAmount, parseSize, readPromptValue, stdinPaths } from "./values";

describe("values", () => {
    it("parses token amounts", () => {
        expect(parseAmount("5k", "--budget")).toBe(5000);
        expect(parseAmount("1.5m", "--budget")).toBe(1_500_000);
        expect(parseAmount("200000", "--budget")).toBe(200_000);
        expect(() => parseAmount("", "--budget")).toThrow(/--budget needs a number/);
    });

    it("parses sizes", () => {
        expect(parseSize("500kb")).toBe(500_000);
        expect(parseSize("1MB")).toBe(1_000_000);
        expect(parseSize("1234")).toBe(1234);
        expect(parseSize("2k")).toBe(2000);
    });

    it("picks the format from --out's extension", () => {
        expect(formatFromOut("prompt.md")).toBe("markdown");
        expect(formatFromOut("a/b.XML")).toBe("xml");
        expect(formatFromOut("p.txt")).toBe("text");
        expect(formatFromOut("p.json")).toBe("json");
        expect(formatFromOut("p.html")).toBeUndefined();
    });

    it("splits stdin into paths", () => {
        expect(stdinPaths("a\r\n\n  # c\n b \n")).toEqual(["a", "b"]);
    });
});

describe("readPromptValue", () => {
    it("uses a preset of the right kind, and text otherwise", async () => {
        const notes: string[] = [];
        expect(await readPromptValue("python", "system", ".", notes)).toBe(
            getPreset("python")!.prompt
        );
        expect(await readPromptValue("Fix it.", "task", ".", notes)).toBe("Fix it.");
        // code-review is a task preset, so as a system prompt it's text
        expect(await readPromptValue("code-review", "system", ".", notes)).toBe("code-review");
        expect(notes).toEqual([
            'Note: "code-review" is a task preset, so --system uses it as text. Use --task for the preset.'
        ]);
    });

    it("suggests a preset for a likely typo", async () => {
        const notes: string[] = [];
        expect(await readPromptValue("code-reveiw", "task", ".", notes)).toBe("code-reveiw");
        expect(notes).toEqual([
            'Note: "code-reveiw" isn\'t a preset; did you mean "code-review"? Using it as text.'
        ]);
    });

    it("reads @file, and explains a missing one", async () => {
        const dir = mkdtempSync(join(tmpdir(), "codepiler-"));
        try {
            writeFileSync(join(dir, "task.md"), "From a file.");
            expect(await readPromptValue("@task.md", "task", dir, [])).toBe("From a file.");
            await expect(readPromptValue("@nope.md", "task", dir, [])).rejects.toThrow(
                'Couldn\'t read "nope.md" for --task.'
            );
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    });
});
