import { describe, expect, it } from "vitest";
import {
    decodeText,
    isIgnoredDirPath,
    isSkippedFileName,
    shouldIncludeRepoPath,
    withCommonRoot
} from "./pre-filter";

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

    it("skips generated text: source maps, minified bundles and snapshots", () => {
        expect(included("repo/public/app.js.map")).toBe(false);
        expect(included("repo/public/vendor.min.js")).toBe(false);
        expect(included("repo/styles/site.min.css")).toBe(false);
        expect(included("repo/src/__snapshots__/a.test.ts.snap")).toBe(false);
        expect(included("repo/src/map.ts")).toBe(true);
    });

    it("skips more kinds of credential files", () => {
        expect(included("repo/infra/terraform.tfstate")).toBe(false);
        expect(included("repo/infra/terraform.tfstate.backup")).toBe(false);
        expect(included("repo/.aws/credentials")).toBe(false);
        expect(included("repo/service-account-prod.json")).toBe(false);
        expect(included("repo/config/secrets.yml")).toBe(false);
        expect(included("repo/docs/credentials.md")).toBe(true);
    });
});

describe("isSkippedFileName", () => {
    it("agrees with shouldIncludeRepoPath on name-only rules", () => {
        const cases: [string, string | undefined][] = [
            ["index.ts", "src"],
            [".env", "repo"],
            [".env.example", "repo"],
            ["Cargo.lock", "repo"],
            ["logo.PNG", "public"],
            ["vendor.min.js", "public"],
            ["credentials", ".aws"],
            ["credentials", "docs"],
            ["service-account-prod.json", "repo"]
        ];
        for (const [name, parent] of cases) {
            expect(isSkippedFileName(name, parent)).toBe(
                !shouldIncludeRepoPath(`repo/${parent}/${name}`, 100)
            );
        }
    });
});

describe("withCommonRoot", () => {
    it("leaves paths that share a project folder alone", () => {
        const items = [{ path: "repo/a.ts" }, { path: "repo/src/b.ts" }];
        expect(withCommonRoot(items, "files")).toBe(items);
    });

    it("puts loose files and separate folders under one folder", () => {
        expect(withCommonRoot([{ path: "a.ts" }, { path: "b.ts" }], "files")).toEqual([
            { path: "files/a.ts" },
            { path: "files/b.ts" }
        ]);
        expect(
            withCommonRoot([{ path: "one/a.ts" }, { path: "two/b.ts" }], "files").map((i) => i.path)
        ).toEqual(["files/one/a.ts", "files/two/b.ts"]);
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

    it("decodes UTF-16LE output from Windows PowerShell without the byte order mark", () => {
        const bytes = new Uint8Array([0xff, 0xfe, 0x68, 0, 0xe9, 0, 0x0d, 0, 0x0a, 0]);
        expect(decodeText(bytes)).toBe("hé\r\n");
    });

    it("decodes UTF-16BE text with a byte order mark", () => {
        expect(decodeText(new Uint8Array([0xfe, 0xff, 0, 0x68, 0, 0xe9]))).toBe("hé");
    });

    it("rejects truncated UTF-16 and binary content starting with a byte order mark", () => {
        expect(decodeText(new Uint8Array([0xff, 0xfe, 0x41]))).toBeNull();
        expect(decodeText(new Uint8Array([0xfe, 0xff, 0, 0, 0, 0x41]))).toBeNull();
    });

    it("rejects content with NUL bytes", () => {
        expect(decodeText(new Uint8Array([0x7f, 0x45, 0x4c, 0x46, 0x00, 0x01]))).toBeNull();
    });
});

describe("a project named like an ignored folder", () => {
    it("is read, while folders of that name inside it are not", () => {
        expect(included("build/src/a.ts")).toBe(true);
        expect(included("vendor/a.ts")).toBe(true);
        expect(included("build/build/a.js")).toBe(false);
    });
});
