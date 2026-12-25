import { describe, expect, it } from "vitest";
import { fakeIo } from "../testing/io";
import { sampleProject } from "../testing/sample";
import { run } from "./run";

const SAMPLE = sampleProject();
const cli = async (argv: string[]) => {
    const fake = fakeIo({ cwd: SAMPLE });
    const code = await run(argv, fake.io);
    return { code, stdout: fake.stdout(), stderr: fake.stderr() };
};

describe("codepiler ls", () => {
    it("lists files with tokens and reasons, and a total", async () => {
        const { code, stdout } = await cli(["ls", "src/index.ts", "--deps"]);
        expect(code).toBe(0);
        const lines = stdout.split("\n");
        expect(lines[0]).toMatch(/^ *\d+  src\/auth\.ts  \(dependency\)$/);
        expect(lines[1]).toMatch(/^ *\d+  src\/index\.ts$/);
        expect(lines[2]).toMatch(/^ *\d+  src\/util\.ts  \(dependency\)$/);
        expect(stdout).toMatch(
            /\n3 files · \d+ tokens in the prompt\n\d+ skipped \(run with --skipped to see them\)\n$/
        );
    });

    it("draws a tree with folder totals, and says whether it fits", async () => {
        const { stdout } = await cli(["ls", "src/index.ts:1-2", "--tree", "-m", "qwen"]);
        expect(stdout).toMatch(
            /^└── src\/  \d+\n    └── index\.ts  \d+\n\n1 file · \d+ tokens in the prompt\n✔ fits Qwen 3\.5 \(0%\)\n/
        );
    });

    it("lists what was skipped, grouped by reason, even when nothing matched", async () => {
        const { stdout } = await cli(["ls", "--skipped"]);
        expect(stdout).toContain("secret-file (1)\n  .env\n");
        expect(stdout).toContain("ignored-folder (1)\n  node_modules/\n");
        const none = await cli(["ls", "--ext", "rs", "--skipped"]);
        expect(none.code).toBe(1);
        expect(none.stdout).toContain("filtered (");
    });

    it("prints JSON without the prompt", async () => {
        const result = JSON.parse((await cli(["ls", "src/util.ts", "--json"])).stdout);
        expect(result.prompt).toBeUndefined();
        expect(result.files[0].path).toBe("src/util.ts");
    });
});

describe("codepiler presets", () => {
    it("lists both kinds, or one", async () => {
        const { stdout } = await cli(["presets"]);
        expect(stdout).toMatch(/^System prompts \(--system\)\n  javascript-typescript  /);
        expect(stdout).toContain("\n\nTasks (--task)\n");
        expect(stdout).toContain("  code-review ");
        const tasks = (await cli(["presets", "--task"])).stdout;
        expect(tasks).toMatch(/^Tasks/);
        expect(tasks).not.toContain("System prompts");
        expect(stdout.split("\n").every((line) => line.length <= 80)).toBe(true);
    });

    it("prints one preset's text exactly, or suggests a slug", async () => {
        const { stdout } = await cli(["presets", "code-review"]);
        expect(stdout).toMatch(/pull request review/);
        expect(stdout.endsWith("\n")).toBe(false);
        const typo = await cli(["presets", "code-reveiw"]);
        expect(typo.code).toBe(1);
        expect(typo.stderr).toContain('Did you mean "code-review"?');
    });

    it("prints JSON", async () => {
        const list = JSON.parse((await cli(["presets", "--json"])).stdout);
        expect(list).toHaveLength(31);
        expect(list[0]).toEqual(
            expect.objectContaining({ kind: "system", slug: "javascript-typescript" })
        );
        expect(JSON.parse((await cli(["presets", "python", "--json"])).stdout).kind).toBe("system");
    });
});

describe("codepiler models", () => {
    it("lists models by provider", async () => {
        const { stdout } = await cli(["models"]);
        expect(stdout).toMatch(/^Anthropic\n  Claude Fable 5\.2 +1M\n/);
        expect(stdout).toMatch(/\n\nOpen weights\n[\s\S]*  Qwen 3\.5 +262K\n$/);
        expect(stdout).not.toContain("No limit");
    });

    it("prints JSON", async () => {
        const list = JSON.parse((await cli(["models", "--json"])).stdout);
        expect(list[0]).toEqual({
            name: "Claude Fable 5.2",
            size: "1M",
            limit: 1_000_000,
            provider: "Anthropic"
        });
    });
});
