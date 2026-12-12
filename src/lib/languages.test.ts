import { describe, expect, it } from "vitest";
import { createLanguageDetector, createPathMatchers, LanguageInfo } from "./languages";

// a small slice of Monaco's registry, in its format
const LANGUAGES: LanguageInfo[] = [
    { id: "plaintext", extensions: [".txt"] },
    { id: "typescript", extensions: [".ts", ".tsx", ".cts", ".mts"] },
    { id: "javascript", extensions: [".js", ".jsx", ".mjs", ".cjs"] },
    { id: "json", extensions: [".json", ".babelrc"] },
    { id: "html", extensions: [".html", ".htm"] },
    { id: "markdown", extensions: [".md", ".markdown"] },
    { id: "ini", extensions: [".ini", ".properties"], filenames: ["config", ".editorconfig"] },
    { id: "shell", extensions: [".sh", ".bash"], firstLine: "^#!.*\\b(bash|sh)\\b" },
    { id: "python", extensions: [".py"], firstLine: "^#!.*\\bpython[0-9.-]*\\b" },
    { id: "dockerfile", extensions: [".dockerfile"], filenames: ["Dockerfile"] },
    { id: "c", extensions: [".c", ".h"] },
    { id: "cpp", extensions: [".cpp", ".h"] }
];

const detect = createLanguageDetector(LANGUAGES);

describe("createLanguageDetector", () => {
    it("picks the language from the extension, ignoring case", () => {
        expect(detect("app/src/index.tsx")).toBe("typescript");
        expect(detect("app/README.MD")).toBe("markdown");
        expect(detect("app/scripts/build.mjs")).toBe("javascript");
    });

    it("prefers a registered file name over the extension", () => {
        expect(detect("app/Dockerfile")).toBe("dockerfile");
        expect(detect("app/.editorconfig")).toBe("ini");
        expect(detect("app/.babelrc")).toBe("json");
    });

    it("lets the first language registered for an extension win", () => {
        expect(detect("app/include/util.h")).toBe("c");
    });

    it("falls back for files Monaco has no language for", () => {
        expect(detect("app/src/App.vue")).toBe("html");
        expect(detect("app/tsconfig.jsonc")).toBe("json");
        expect(detect("app/.env.example")).toBe("ini");
        expect(detect("app/.gitignore")).toBe("shell");
        expect(detect("app/Dockerfile.prod")).toBe("dockerfile");
    });

    it("reads the first line of scripts without an extension", () => {
        expect(detect("app/bin/deploy", "#!/usr/bin/env python3")).toBe("python");
        expect(detect("app/bin/run", "#!/bin/bash")).toBe("shell");
    });

    it("shows anything else as plain text", () => {
        expect(detect("app/LICENSE")).toBe("plaintext");
        expect(detect("app/data.unknown")).toBe("plaintext");
    });

    it("skips fallbacks whose language isn't registered", () => {
        const minimal = createLanguageDetector([{ id: "plaintext" }]);
        expect(minimal("app/App.vue")).toBe("plaintext");
    });
});

describe("createPathMatchers", () => {
    const matchers = createPathMatchers(LANGUAGES);
    const match = (path: string) =>
        matchers.find(({ pattern }) => new RegExp(`^${pattern}$`, "i").test(path))?.id;

    it("agrees with the detector on paths", () => {
        for (const path of [
            "app/src/index.tsx",
            "app/Dockerfile",
            "app/.editorconfig",
            "app/include/util.h",
            "app/src/App.vue",
            "app/.env.local",
            "app/.gitignore",
            "app/a b/c (1).py"
        ]) {
            expect(match(path), path).toBe(detect(path));
        }
    });

    it("doesn't treat a file name as an extension of a longer name", () => {
        expect(match("app/myconfig")).toBeUndefined();
        expect(match("app/Dockerfile")).toBe("dockerfile");
    });

    it("escapes regular expression characters in extensions", () => {
        expect(match("app/indexXts")).toBeUndefined();
    });
});
