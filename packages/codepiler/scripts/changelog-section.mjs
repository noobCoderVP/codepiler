/* eslint-disable no-console -- command-line output */
// Prints the CHANGELOG section of the package's version (or the version given), for the
// GitHub release notes.
//
//   node packages/codepiler/scripts/changelog-section.mjs [version]

import { readFileSync } from "node:fs";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const version =
    process.argv[2]?.replace(/^codepiler-v/, "") ?? JSON.parse(read("../package.json")).version;
const lines = read("../CHANGELOG.md").split(/\r?\n/);

const start = lines.findIndex(
    (line) => line.startsWith(`## ${version} `) || line === `## ${version}`
);
if (start === -1) {
    console.error(`CHANGELOG.md has no section for ${version}.`);
    process.exit(1);
}
const end = lines.findIndex((line, index) => index > start && line.startsWith("## "));
console.log(
    lines
        .slice(start + 1, end === -1 ? undefined : end)
        .join("\n")
        .trim()
);
