import { execSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { sampleProject } from "./testing/sample";

// Runs the built command the way users get it: the real bin, shebang and bundle.

const PACKAGE = fileURLToPath(new URL("..", import.meta.url));
const SAMPLE = sampleProject();

const codepiler = (...args: string[]) =>
    spawnSync(process.execPath, [`${PACKAGE}/bin/codepiler.js`, ...args], {
        cwd: SAMPLE,
        encoding: "utf8"
    });

beforeAll(() => {
    execSync("npm run build", { cwd: PACKAGE, stdio: "ignore" });
}, 120_000);

describe("the built codepiler command", () => {
    it("builds a prompt", () => {
        const { status, stdout, stderr } = codepiler("src", "-f", "markdown");
        expect(status).toBe(0);
        expect(stdout).toMatch(/^## src\/auth\.ts\n/);
        expect(stderr).toMatch(/✔ 6 files/);
    });

    it("runs ls --tree, presets and --version", () => {
        expect(codepiler("ls", "--tree").stdout).toMatch(/├── src\/  \d+/);
        expect(codepiler("presets", "code-review").stdout).toMatch(/pull request review/);
        const pkg = JSON.parse(readFileSync(`${PACKAGE}/package.json`, "utf8"));
        expect(codepiler("--version").stdout).toBe(`${pkg.version}\n`);
    });

    it("exits 1 for a bad option", () => {
        const { status, stderr } = codepiler("--nope");
        expect(status).toBe(1);
        expect(stderr).toContain('Unknown option "--nope"');
    });

    it("keeps codepiler/core free of Node built-ins", () => {
        const seen = new Set<string>();
        const visit = (file: string) => {
            if (seen.has(file)) return;
            seen.add(file);
            const code = readFileSync(`${PACKAGE}/dist/${file}`, "utf8");
            expect(code).not.toMatch(/from\s*["']node:/);
            for (const [, chunk] of code.matchAll(/from\s*["']\.\/([^"']+)["']/g)) visit(chunk);
        };
        visit("core.js");
        expect(readFileSync(`${PACKAGE}/bin/codepiler.js`, "utf8")).not.toContain("\r");
    });
});
