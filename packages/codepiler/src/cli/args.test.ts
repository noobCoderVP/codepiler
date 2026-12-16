import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { fakeIo } from "../testing/io";
import { parseCli } from "./args";
import { UsageError } from "./io";
import { toPileOptions } from "./values";

const ROOT = resolve("/work/app");
const options = async (argv: string[], stdin?: string) =>
    (await toPileOptions(parseCli(argv), fakeIo({ cwd: ROOT, stdin }).io)).options;

describe("parseCli", () => {
    it("tells the command word from a path", () => {
        expect(parseCli(["ls", "src"])).toMatchObject({ command: "ls", positionals: ["src"] });
        expect(parseCli(["./ls"])).toMatchObject({ command: "pile", positionals: ["./ls"] });
        expect(parseCli(["presets", "--task"]).values.task).toBe(true);
    });

    it("lets --deps and --dependents leave out their number", () => {
        expect(parseCli(["--deps", "src"])).toMatchObject({
            values: { deps: "1" },
            positionals: ["src"]
        });
        expect(parseCli(["--deps", "2", "src"]).values.deps).toBe("2");
        expect(parseCli(["src", "--dependents"]).values.dependents).toBe("1");
    });

    it("suggests the closest option for a typo", () => {
        expect(() => parseCli(["--formt", "xml"])).toThrow(
            'Unknown option "--formt". Did you mean "--format"?'
        );
        expect(() => parseCli(["-x"])).toThrow(UsageError);
    });

    it("takes paths after --, even ones that start with -", () => {
        expect(parseCli(["--", "-odd", "--deps"]).positionals).toEqual(["-odd", "--deps"]);
    });
});

describe("toPileOptions", () => {
    it("maps every flag to its option", async () => {
        const result = await options([
            "src",
            "--no-default-ignore",
            "--no-gitignore",
            "--include-secret-files",
            "--max-file-size",
            "1mb",
            "--include",
            "src/**",
            "--include",
            "lib/**",
            "--exclude",
            "**/*.test.ts",
            "--ext",
            "ts, tsx",
            "--exclude-ext",
            "md",
            "--min-tokens",
            "1k",
            "--max-tokens",
            "5k",
            "--grep",
            "useAuth",
            "--regex",
            "--case-sensitive",
            "--whole-word",
            "--deps",
            "2",
            "--dependents",
            "--lines",
            "src/a.ts:10-50",
            "-f",
            "xml",
            "--tree",
            "-s",
            "be brief",
            "-s",
            "be kind",
            "-t",
            "code-review",
            "--root-name",
            "-m",
            "opus",
            "--budget",
            "200k"
        ]);
        expect(result).toMatchObject({
            root: ROOT,
            paths: ["src"],
            defaultIgnores: false,
            gitignore: false,
            includeSecretFiles: true,
            maxFileSize: 1_000_000,
            include: ["src/**", "lib/**"],
            exclude: ["**/*.test.ts"],
            extensions: ["ts", "tsx"],
            excludeExtensions: ["md"],
            minTokens: 1000,
            maxTokens: 5000,
            grep: { query: "useAuth", regex: true, caseSensitive: true, wholeWord: true },
            deps: 2,
            dependents: 1,
            ranges: { "src/a.ts": { start: 10, end: 50 } },
            format: "xml",
            tree: true,
            system: "be brief\n\nbe kind",
            rootName: true,
            model: "opus",
            budget: 200_000
        });
        expect(result.task).toMatch(/pull request review/);
    });

    it("keeps the defaults when no flag is given", async () => {
        expect(await options([])).toMatchObject({
            paths: undefined,
            defaultIgnores: true,
            gitignore: true,
            includeSecretFiles: false
        });
    });

    it("makes paths relative to --root, and rejects one outside it", async () => {
        expect((await options(["--root", "..", "src/a.ts:3"])).paths).toEqual(["app/src/a.ts:3-3"]);
        expect((await options(["https://github.com/o/r"])).paths).toEqual([
            "https://github.com/o/r"
        ]);
        await expect(options(["../other"])).rejects.toThrow(/outside the project folder/);
    });

    it("reads paths from stdin, without blank lines and comments", async () => {
        const result = await options(["--stdin", "lib"], "src/a.ts\r\n\n# a comment\nsrc/b.ts\n");
        expect(result.paths).toEqual(["lib", "src/a.ts", "src/b.ts"]);
    });

    it("takes the GitHub token from the environment", async () => {
        const io = fakeIo({ cwd: ROOT, env: { GITHUB_TOKEN: "t" } }).io;
        expect((await toPileOptions(parseCli([]), io)).options.token).toBe("t");
    });

    it("rejects bad numbers and --lines without lines", async () => {
        await expect(options(["--max-tokens", "lots"])).rejects.toThrow(
            /--max-tokens needs a number/
        );
        await expect(options(["--deps=x"])).rejects.toThrow(/--deps needs a whole number/);
        await expect(options(["--lines", "src/a.ts"])).rejects.toThrow(/--lines needs/);
        await expect(options(["--max-file-size", "big"])).rejects.toThrow(/--max-file-size/);
    });
});
