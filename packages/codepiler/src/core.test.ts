// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import * as core from "./core";

// codepiler/core must run in browsers: here it runs under jsdom. The end-to-end test checks
// that the built core.js imports no Node built-ins.

describe("codepiler/core", () => {
    it("finds relative Dart dependencies through the public API", () => {
        const files = [
            {
                path: "lib/main.dart",
                content: "import 'widget.dart'; import 'package:other/other.dart';"
            },
            { path: "lib/widget.dart", content: "part 'widget.g.dart';" },
            { path: "lib/widget.g.dart", content: "part of 'widget.dart';" }
        ];
        expect(
            core.findDependencies(files, ["lib/main.dart"], { depth: 2, direction: "imports" })
        ).toEqual(["lib/widget.dart", "lib/widget.g.dart"]);
    });
    it("builds a prompt from files in memory", () => {
        const { prompt, tokens, files } = core.pileFiles(
            [
                { path: "server/routes.ts", content: "a\nb\nc" },
                { path: "server/.gitignore", content: "*.gen.ts" },
                { path: "server/x.gen.ts", content: "generated" }
            ],
            {
                format: "xml",
                ranges: { "server/routes.ts": { start: 2, end: 3 } },
                include: ["**/*.ts"]
            }
        );
        expect(prompt).toBe(
            '<repository>\n  <file path="server/routes.ts" lines="2-3">\n<![CDATA[\nb\nc\n]]>\n  </file>\n</repository>'
        );
        expect(tokens).toBe(core.countTokens(prompt));
        expect(files.map((f) => f.path)).toEqual(["server/routes.ts"]);
    });

    it("exports the building blocks with paths as given", () => {
        const files = [
            { path: "src/a.ts", content: 'import "./b";' },
            { path: "src/b.ts", content: "" }
        ];
        expect(
            core.findDependencies(files, ["src/a.ts"], { depth: 1, direction: "imports" })
        ).toEqual(["src/b.ts"]);
        expect(core.buildDocument("text", files).content).toContain("===== FILE: src/a.ts =====");
        expect(core.buildProjectTree(["a/b.ts"])).toBe("a/\n└── b.ts");
        expect(core.assemblePrompt("code", "sys", "task")).toBe("sys\n\ncode\n\ntask");
        expect(core.findSecrets([{ path: "k", content: "AKIAIOSFODNN7EXAMPLE" }])).toHaveLength(1);
        expect(core.findModel("opus")[0].name).toBe("Claude Opus 5.5");
        expect(core.getPreset("code-review")?.kind).toBe("task");
        expect(core.FORMAT_EXTENSIONS.markdown).toBe("md");
        expect(core.MODEL_PRESETS.length).toBeGreaterThan(1);
        expect(new core.CodepilerError("NO_FILES", "x").code).toBe("NO_FILES");
    });
});
