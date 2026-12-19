/* eslint-disable no-console -- command-line output */
// Fails unless the release tag is "codepiler-v" + the version in package.json, so a tag can't
// publish a version that wasn't committed.
//
//   node packages/codepiler/scripts/check-tag.mjs codepiler-v0.1.0

import { readFileSync } from "node:fs";

const tag = process.argv[2];
const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

if (tag !== `codepiler-v${version}`) {
    console.error(
        `The tag "${tag}" doesn't match the package version: expected "codepiler-v${version}".`
    );
    process.exit(1);
}
console.log(`Tag ${tag} matches the package version.`);
