// Builds a large, realistic project for import performance tests.
//
//   node scripts/make-perf-fixture.mjs [sourceFiles=10000] [outDir=.perf-fixture]
//
// Creates <outDir>/project with the source files spread over nested folders, next to a
// 100k-file node_modules, a dist/ and .git/ folder, and a .gitignore'd generated/ folder.
// Seeded, so every run makes the same project. Turn on timings in the app with
// localStorage.codepiler_perf = "1", then import the folder and read the console table.

import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const sourceFiles = Number(process.argv[2] ?? 10_000);
const outDir = process.argv[3] ?? ".perf-fixture";
const root = join(outDir, "project");

let seed = 42;
function random() {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    return seed / 2_147_483_648;
}
const pick = (items) => items[Math.floor(random() * items.length)];

const WORDS = ["user", "order", "cart", "item", "price", "token", "session", "query", "cache"];
const EXTENSIONS = ["ts", "ts", "tsx", "tsx", "js", "md", "json", "py", "css"];

function codeText(bytes) {
    const lines = [];
    let size = 0;
    while (size < bytes) {
        const a = pick(WORDS);
        const b = pick(WORDS);
        const line = `export function ${a}To${b}${lines.length}(${a}: number) { return ${a} * ${Math.floor(random() * 100)}; }`;
        lines.push(line);
        size += line.length + 1;
    }
    return lines.join("\n");
}

function write(path, content) {
    mkdirSync(join(path, ".."), { recursive: true });
    writeFileSync(path, content);
}

rmSync(outDir, { recursive: true, force: true });

// source files, 1–30 KB, up to 6 folders deep
for (let index = 0; index < sourceFiles; index += 1) {
    const depth = 1 + Math.floor(random() * 6);
    const folders = Array.from({ length: depth }, () => `${pick(WORDS)}s`);
    const ext = pick(EXTENSIONS);
    const size = 1_000 + Math.floor(random() * 29_000);
    write(join(root, "src", ...folders, `file${index}.${ext}`), codeText(size));
}
write(join(root, "README.md"), "# Perf fixture\n");
write(join(root, "package.json"), JSON.stringify({ name: "perf-fixture" }, null, 4));
write(join(root, ".gitignore"), "generated/\n");

// what a real project carries next to its source
for (let pkg = 0; pkg < 1_000; pkg += 1) {
    for (let file = 0; file < 100; file += 1) {
        write(
            join(root, "node_modules", `pkg${pkg}`, "lib", `f${file}.js`),
            "module.exports = 1;\n"
        );
    }
}
for (let file = 0; file < 3_000; file += 1) {
    write(join(root, "dist", `chunk${file}.js`), "console.log(1);\n");
    write(join(root, ".git", "objects", `${file % 100}`, `obj${file}`), "x");
}
for (let file = 0; file < 2_000; file += 1) {
    write(join(root, "generated", `gen${file}.ts`), codeText(2_000));
}

// eslint-disable-next-line no-console -- command-line output
console.log(`Created ${root}: ${sourceFiles} source files, ~108k files to skip.`);
