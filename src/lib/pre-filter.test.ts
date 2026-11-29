import { describe, expect, it } from "vitest";
import { decodeText, isIgnoredDirPath, shouldIncludeRepoPath } from "./pre-filter";

const included = (path: string, size = 100) => shouldIncludeRepoPath(path, size);

describe("shouldIncludeRepoPath", () => {
    it("keeps ordinary source files", () => {
        expect(included("repo/src/index.ts")).toBe(true);
        expect(included("repo/Makefile")).toBe(true);
    });

    it("skips files that usually hold secrets", () => {
        expect(included("repo/.env")).toBe(false);
        expect(included("repo/.env.local")).toBe(false);
        expect(included("repo/config/.env.production")).toBe(false);
        expect(included("repo/certs/server.pem")).toBe(false);
        expect(included("repo/.ssh/id_ed25519")).toBe(false);
        expect(included("repo/.npmrc")).toBe(false);
    });

    it("keeps env templates, which hold no values", () => {
        expect(included("repo/.env.example")).toBe(true);
        expect(included("repo/.env.sample")).toBe(true);
    });

    it("skips lockfiles", () => {
        expect(included("repo/package-lock.json")).toBe(false);
        expect(included("repo/pnpm-lock.yaml")).toBe(false);
        expect(included("repo/Cargo.lock")).toBe(false);
        expect(included("repo/go.sum")).toBe(false);
    });

    it("skips dependency and build folders at any depth", () => {
        expect(included("repo/node_modules/x/index.js")).toBe(false);
        expect(included("repo/packages/app/dist/main.js")).toBe(false);
    });

    it("skips ambiguous folder names only directly under the root", () => {
        expect(included("repo/bin/tool")).toBe(false);
        expect(included("repo/out/index.html")).toBe(false);
        expect(included("repo/src/bin/main.rs")).toBe(true);
        expect(included("repo/scripts/env/setup.sh")).toBe(true);
    });

    it("skips binary extensions and large files", () => {
        expect(included("repo/logo.png")).toBe(false);
        expect(included("repo/src/big.ts", 200_001)).toBe(false);
    });
});

describe("isIgnoredDirPath", () => {
    it("matches the same folders as file paths", () => {
        expect(isIgnoredDirPath("repo/node_modules")).toBe(true);
        expect(isIgnoredDirPath("repo/bin")).toBe(true);
        expect(isIgnoredDirPath("repo/src/bin")).toBe(false);
    });
});

describe("decodeText", () => {
    it("decodes UTF-8 text", () => {
        expect(decodeText(new TextEncoder().encode("héllo"))).toBe("héllo");
    });

    it("rejects content with NUL bytes", () => {
        expect(decodeText(new Uint8Array([0x7f, 0x45, 0x4c, 0x46, 0x00, 0x01]))).toBeNull();
    });
});
