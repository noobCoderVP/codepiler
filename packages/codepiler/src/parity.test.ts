import { describe, expect, it } from "vitest";
import {
    assemblePrompt,
    buildDocument,
    buildProjectTree,
    ViewerFormat
} from "@/lib/viewer-formatters";
import { pileFiles } from "./core";

// The package must build exactly the app's prompt. This builds it the way the app's viewer
// does (OneFileViewer: buildDocument, then assemblePrompt) and compares.

const files = [
    { path: "README.md", content: "# Demo\n\nRun it." },
    { path: "src/a.ts", content: 'import { b } from "./b";\n\nexport const a = () => b;\n' },
    { path: "src/b.ts", content: "export const b = 1;\nconsole.log(`]]> and ``` inside`);" },
    { path: "src/x <y>.ts", content: 'export const q = "&";' }
];
// pileFiles puts in-memory files under the folder "project"
const appFiles = files.map((f) => ({ ...f, path: `project/${f.path}`, size: f.content.length }));
const system = "You are a careful reviewer.";
const task = "Find the bug.";

describe("prompt parity with the app", () => {
    describe.each<ViewerFormat>(["text", "markdown", "xml", "json"])("%s", (format) => {
        it.each([
            ["plain", {}],
            ["with a tree", { tree: true }],
            ["with a line range", { ranges: { "src/a.ts": { start: 2, end: 3 } } }],
            ["with system and task", { system, task }],
            [
                "with everything",
                { tree: true, system, task, ranges: { "src/b.ts": { start: 2, end: 2 } } }
            ]
        ])(
            "%s",
            (
                _,
                options: {
                    tree?: boolean;
                    system?: string;
                    task?: string;
                    ranges?: Record<string, { start: number; end: number }>;
                }
            ) => {
                const tree = options.tree
                    ? buildProjectTree(appFiles.map((f) => f.path))
                    : undefined;
                const ranges = Object.fromEntries(
                    Object.entries(options.ranges ?? {}).map(([path, range]) => [
                        `project/${path}`,
                        range
                    ])
                );
                const app = assemblePrompt(
                    buildDocument(format, appFiles, { tree, ranges }).content,
                    options.system ?? "",
                    options.task ?? ""
                );

                expect(pileFiles(files, { ...options, format, rootName: true }).prompt).toBe(app);
            }
        );
    });
});
