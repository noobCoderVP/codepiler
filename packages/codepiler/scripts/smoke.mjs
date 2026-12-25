/* eslint-disable no-console -- command-line output */
// Tests the package the way a user gets it: packs the tarball, checks what's in it, installs
// it in an empty project and runs the command and both entries from there.
//
//   npm run build:package && node packages/codepiler/scripts/smoke.mjs

import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const PACKAGE = fileURLToPath(new URL("..", import.meta.url));
const FIXTURE = join(PACKAGE, "fixtures", "sample");
const { version } = JSON.parse(readFileSync(join(PACKAGE, "package.json"), "utf8"));
const MAX_BYTES = 2_000_000;
const ALLOWED = [
    /^dist\//,
    /^bin\//,
    /^README\.md$/,
    /^LICENSE$/,
    /^CHANGELOG\.md$/,
    /^package\.json$/
];
const REQUIRED = [
    "package.json",
    "README.md",
    "LICENSE",
    "CHANGELOG.md",
    "bin/codepiler.js",
    "dist/index.js",
    "dist/index.d.ts",
    "dist/core.js",
    "dist/core.d.ts",
    "dist/cli/main.js"
];

const windows = process.platform === "win32";

/**
 * Runs a command and returns its stdout. npm and npx are .cmd files on Windows, which need a
 * shell there; node gets none, so its arguments reach it exactly as written.
 */
function sh(command, args, cwd) {
    const shell = windows && command !== "node";
    return execFileSync(command === "node" ? process.execPath : command, args, {
        cwd,
        encoding: "utf8",
        shell,
        stdio: ["ignore", "pipe", "pipe"]
    });
}

function check(condition, message) {
    if (!condition) {
        console.error(`✖ ${message}`);
        process.exit(1);
    }
    console.log(`✔ ${message}`);
}

const work = mkdtempSync(join(tmpdir(), "codepiler-smoke-"));
try {
    // 1. what would be published
    // npm 12 lists the packages in an object, by name; older versions in an array
    const [packed] = Object.values(JSON.parse(sh("npm", ["pack", "--dry-run", "--json"], PACKAGE)));
    const files = packed.files.map((f) => f.path);
    const stray = files.filter((path) => !ALLOWED.some((pattern) => pattern.test(path)));
    check(
        stray.length === 0,
        `the tarball holds only what users need${stray.length ? `: ${stray.join(", ")}` : ""}`
    );
    const missing = REQUIRED.filter((path) => !files.includes(path));
    check(
        missing.length === 0,
        `the tarball has every expected file${missing.length ? `: missing ${missing.join(", ")}` : ""}`
    );
    check(packed.size < MAX_BYTES, `the tarball is under 2 MB (${packed.size} bytes)`);

    // 2. install it in an empty project
    const tarball = join(work, packed.filename);
    sh("npm", ["pack", "--pack-destination", work], PACKAGE);
    const project = join(work, "project");
    mkdirSync(project);
    writeFileSync(
        join(project, "package.json"),
        JSON.stringify({ name: "smoke", private: true, type: "module" })
    );
    sh("npm", ["install", "--no-audit", "--no-fund", tarball], project);

    // 3. the command
    check(
        sh("npx", ["codepiler", "--version"], project).trim() === version,
        `npx codepiler --version prints ${version}`
    );
    const prompt = sh("npx", ["codepiler", FIXTURE, "--root", FIXTURE, "-q"], project);
    check(
        prompt.includes("===== FILE: src/index.ts ====="),
        "npx codepiler builds a prompt of the fixture"
    );

    // 4. both entries
    const fromNode = sh(
        "node",
        [
            "--input-type=module",
            "-e",
            `import { pile } from "codepiler"; const r = await pile({ root: ${JSON.stringify(FIXTURE)} }); console.log(r.files.length);`
        ],
        project
    );
    check(Number(fromNode) > 0, 'import { pile } from "codepiler" reads files');
    const fromCore = sh(
        "node",
        [
            "--input-type=module",
            "-e",
            `import { pileFiles } from "codepiler/core"; console.log(pileFiles([{ path: "a.ts", content: "x" }]).prompt);`
        ],
        project
    );
    check(
        fromCore.startsWith("===== FILE: a.ts ====="),
        'import { pileFiles } from "codepiler/core" works'
    );

    // 5. the types, as a TypeScript user with nodenext resolution sees them
    writeFileSync(
        join(project, "check.ts"),
        [
            'import { pile, type PileResult } from "codepiler";',
            'import { pileFiles } from "codepiler/core";',
            "const a: Promise<PileResult> = pile({ paths: ['src'], deps: 1 });",
            "const b: number = pileFiles([{ path: 'a.ts', content: '' }]).tokens;",
            "export { a, b };",
            ""
        ].join("\n")
    );
    writeFileSync(
        join(project, "tsconfig.json"),
        JSON.stringify({
            compilerOptions: {
                module: "nodenext",
                moduleResolution: "nodenext",
                strict: true,
                noEmit: true,
                skipLibCheck: false,
                types: []
            },
            files: ["check.ts"]
        })
    );
    const tsc = join(PACKAGE, "..", "..", "node_modules", "typescript", "bin", "tsc");
    sh("node", [tsc, "-p", "tsconfig.json"], project);
    check(true, "both entries type-check for a TypeScript user (nodenext)");
} catch (error) {
    console.error(`✖ ${error.message}\n${error.stdout ?? ""}${error.stderr ?? ""}`);
    process.exitCode = 1;
} finally {
    rmSync(work, { recursive: true, force: true });
}
