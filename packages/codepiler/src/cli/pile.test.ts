import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { pile } from "../index";
import { fakeIo } from "../testing/io";
import { sampleProject } from "../testing/sample";
import { run } from "./run";

const SAMPLE = sampleProject();
const cli = async (argv: string[], options: Parameters<typeof fakeIo>[0] = { cwd: SAMPLE }) => {
    const fake = fakeIo(options);
    const code = await run(argv, fake.io);
    return { code, ...fake };
};

describe("codepiler (default command)", () => {
    let dir: string;
    beforeEach(() => {
        dir = mkdtempSync(join(tmpdir(), "codepiler-"));
    });
    afterEach(() => rmSync(dir, { recursive: true, force: true }));

    it("writes exactly pile()'s prompt to stdout, and a summary to stderr", async () => {
        const { code, stdout, stderr } = await cli(["src", "--tree", "-t", "code-review"]);
        const expected = await pile({
            root: SAMPLE,
            paths: ["src"],
            tree: true,
            task: (await import("../presets")).getPreset("code-review")!.prompt
        });
        expect(code).toBe(0);
        expect(stdout()).toBe(expected.prompt);
        expect(stderr()).toContain("⚠ src/config.ts looks like it holds an AWS access key\n");
        expect(stderr()).toMatch(/✔ 6 files · [\d.]+K? tokens · text\n$/);
    });

    it("prints the result as JSON", async () => {
        const { stdout } = await cli(["src/util.ts", "--json", "-m", "opus"]);
        const result = JSON.parse(stdout());
        expect(result.files).toEqual([
            expect.objectContaining({ path: "src/util.ts", reason: "selected" })
        ]);
        expect(result.budget).toMatchObject({ name: "Claude Opus 5.5", over: false });
    });

    it("leaves its own --out file out of the next prompt", async () => {
        writeFileSync(join(dir, "a.ts"), "export const a = 1;\n");
        await cli(["-o", "prompt.txt"], { cwd: dir });
        const first = readFileSync(join(dir, "prompt.txt"), "utf8");
        await cli(["-o", "prompt.txt"], { cwd: dir });
        expect(first).toContain("a.ts");
        expect(readFileSync(join(dir, "prompt.txt"), "utf8")).toBe(first);
    });

    it("writes to --out, creating folders, in the format its extension names", async () => {
        const out = join(dir, "deep", "prompt.md");
        const { code, stdout, stderr } = await cli(["src/util.ts", "-o", out, "-q"]);
        expect(code).toBe(0);
        expect(stdout()).toBe("");
        expect(readFileSync(out, "utf8")).toMatch(/^## src\/util\.ts\n\n```ts\n/);
        // --quiet hides the summary, not the warnings
        expect(stderr()).toBe("");
    });

    it("copies to the clipboard, and fails only when that was the only output", async () => {
        const copied = await cli(["src/util.ts", "--copy"]);
        expect(copied.copied[0]).toContain("===== FILE: src/util.ts =====");
        expect(copied.stdout()).toBe("");
        expect(copied.stderr()).toMatch(/→ clipboard\n$/);

        const failed = await cli(["src/util.ts", "--copy"], { cwd: SAMPLE, copyFails: true });
        expect(failed.code).toBe(1);
        expect(failed.stderr()).toContain("⚠ Couldn't copy: install xclip");
        const withOut = await cli(["src/util.ts", "-c", "-o", join(dir, "p.txt")], {
            cwd: SAMPLE,
            copyFails: true
        });
        expect(withOut.code).toBe(0);
    });

    it("exits 2 with --strict when secrets are found or the budget is passed, and still writes", async () => {
        const secret = await cli(["src", "--strict"]);
        expect(secret.code).toBe(2);
        expect(secret.stdout()).toContain("src/config.ts");
        const over = await cli(["src/util.ts", "--strict", "--budget", "5"]);
        expect(over.code).toBe(2);
        expect(over.stderr()).toMatch(/✖ 1 file · \d+ tokens · text · over the budget of 5 by \d+/);
        expect((await cli(["src/util.ts", "--strict"])).code).toBe(0);
    });

    it("warns for secret files included on request, even with --quiet", async () => {
        const { stderr, stdout } = await cli([".env", "--include-secret-files", "-q"]);
        expect(stdout()).toContain("API_KEY=");
        expect(stderr()).toBe("⚠ .env usually holds credentials, and is in the prompt.\n");
    });

    it("reads paths from --stdin", async () => {
        const { stdout } = await cli(["--stdin", "-q"], {
            cwd: SAMPLE,
            stdin: "src/util.ts\r\n\n# skip\nREADME.md\n"
        });
        expect(stdout()).toMatch(
            /^===== FILE: README\.md =====[\s\S]*===== FILE: src\/util\.ts =====/
        );
    });

    it("explains when no files match, and a bad option", async () => {
        const none = await cli(["--ext", "rs"]);
        expect(none.code).toBe(1);
        expect(none.stderr()).toMatch(
            /^codepiler: No files matched\. \d+ were skipped \(run "codepiler ls --skipped"/
        );

        const bad = await cli(["--formt", "xml"]);
        expect(bad.code).toBe(1);
        expect(bad.stderr()).toContain('Did you mean "--format"?\nRun "codepiler --help"');

        expect((await cli(["-m", "claude"])).stderr()).toMatch(/matches several models/);
    });

    it("notes a likely preset typo", async () => {
        const { stderr } = await cli(["src/util.ts", "-t", "code-reveiw", "-q"]);
        expect(stderr()).toBe(
            'Note: "code-reveiw" isn\'t a preset; did you mean "code-review"? Using it as text.\n'
        );
    });

    it("prints help and the version", async () => {
        expect((await cli(["--help"])).stdout()).toMatch(/^codepiler: turn the files/);
        expect((await cli(["ls", "-h"])).stdout()).toMatch(/^codepiler ls/);
        expect((await cli(["-v"])).stdout()).toMatch(/^\d+\.\d+\.\d+\n$/);
    });
});
