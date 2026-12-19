import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MONACO_VERSION } from "./monaco-setup";

describe("MONACO_VERSION", () => {
    it("is the installed monaco-editor, so the downloaded editor matches its types", () => {
        // the package's exports don't include package.json, so it is read from disk
        const installed = JSON.parse(
            readFileSync("node_modules/monaco-editor/package.json", "utf8")
        ) as { version: string };

        expect(MONACO_VERSION).toBe(installed.version);
    });
});
