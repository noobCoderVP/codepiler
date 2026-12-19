import { describe, expect, it } from "vitest";
import { countText } from "@/lib/count-text";
import { CodepilerError } from "./errors";
import { Format } from "./options";
import { runPipeline } from "./pipeline";

const file = (path: string, content: string) => ({
    path: `p/${path}`,
    content,
    size: content.length
});

// No file starts or ends with whitespace, so the app's token shortcut (count the code once,
// count the rest around it) gives the count of the whole prompt.
const project = [
    file("src/a.ts", 'import { b } from "./b";\nexport const a = b + 1;'),
    file("src/b.ts", "export const b = 2;"),
    file("src/keys.ts", 'export const key = "AKIAIOSFODNN7EXAMPLE";'),
    file(".env", "SECRET=1"),
    file("logo.png", "png")
];

describe("runPipeline", () => {
    it.each<Format>(["text", "markdown", "json", "xml"])(
        "gives the app's token total in %s, the prompt's real one but for XML",
        (format) => {
            const result = runPipeline(project, "p", {
                format,
                tree: true,
                system: "You review code.",
                task: "Find bugs.",
                ranges: { "src/a.ts": { start: 2, end: 2 } }
            });
            const real = countText(result.prompt);
            // In XML an empty "<![CDATA[\n\n]]>" tokenizes differently from the one around
            // the code, so the app's total is off by about a token per whole file.
            const slack = format === "xml" ? result.files.length : 0;
            expect(Math.abs(result.tokens - real)).toBeLessThanOrEqual(slack);
            expect(result.format).toBe(format);
        }
    );

    it("reports files without the root, with line ranges and their tokens", () => {
        const result = runPipeline(project, "p", { ranges: { "src/a.ts": { start: 2, end: 9 } } });
        expect(result.files[0]).toEqual({
            path: "src/a.ts",
            tokens: countText("export const a = b + 1;"),
            size: project[0].size,
            lines: { start: 2, end: 2 },
            reason: "selected"
        });
        expect(result.skipped).toEqual([
            { path: ".env", reason: "secret-file" },
            { path: "logo.png", reason: "binary" }
        ]);
        expect(result.prompt).toContain("===== FILE: src/a.ts (lines 2-2) =====");
    });

    it("keeps the root with rootName", () => {
        const result = runPipeline(project, "p", { rootName: true, include: ["src/b.ts"] });
        expect(result.prompt).toBe("===== FILE: p/src/b.ts =====\nexport const b = 2;");
        expect(result.files[0].path).toBe("p/src/b.ts");
    });

    it("reports secrets in the chosen files", () => {
        expect(runPipeline(project, "p", {}).secrets).toEqual([
            { path: "src/keys.ts", kind: "AWS access key" }
        ]);
    });

    it("warns about secret files included on request", () => {
        const result = runPipeline(project, "p", { includeSecretFiles: true });
        expect(result.files.map((f) => f.path)).toContain(".env");
        expect(result.warnings).toEqual([".env usually holds credentials, and is in the prompt."]);
    });

    it("throws NO_FILES with the number skipped and the list", () => {
        let error: CodepilerError | undefined;
        try {
            runPipeline(project, "p", { include: ["nothing/**"] });
        } catch (caught) {
            error = caught as CodepilerError;
        }
        expect(error?.code).toBe("NO_FILES");
        expect(error?.message).toMatch(/^No files matched\. 5 were skipped/);
        expect(error?.skipped).toHaveLength(5);
        expect(() => runPipeline([], "p", {})).toThrow(/^No files matched\.$/);
    });

    it("compares the total with a model or a budget", () => {
        const result = runPipeline(project, "p", { model: "opus" });
        expect(result.budget).toEqual({ name: "Claude Opus 5.5", limit: 1_000_000, over: false });
        expect(runPipeline(project, "p", { model: "opus", budget: 5 }).budget).toEqual({
            name: "custom",
            limit: 5,
            over: true
        });
        expect(runPipeline(project, "p", {}).budget).toBeNull();
        expect(() => runPipeline(project, "p", { model: "gpt" })).toThrow(/several models/);
        expect(() => runPipeline(project, "p", { model: "nope" })).toThrow(CodepilerError);
    });

    it("adds what the reader skipped and warned about", () => {
        const result = runPipeline(
            project,
            "p",
            {},
            {
                skipped: [{ path: "p/node_modules/", reason: "ignored-folder" }],
                warnings: ["Part of the repo is missing."]
            }
        );
        expect(result.skipped[0]).toEqual({ path: "node_modules/", reason: "ignored-folder" });
        expect(result.warnings).toEqual(["Part of the repo is missing."]);
    });
});
