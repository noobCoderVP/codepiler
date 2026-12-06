import { describe, expect, it, vi } from "vitest";
import { findSecrets } from "./detect-secrets";

const file = (path: string, content: string) => ({ path, content, size: content.length });

describe("findSecrets", () => {
    it("finds well-known key formats", () => {
        const findings = findSecrets([
            file("r/aws.ts", 'const id = "AKIAABCDEFGHIJKLMNOP";'),
            file("r/key.txt", "-----BEGIN RSA PRIVATE KEY-----\nabc"),
            file("r/gh.ts", `token = "ghp_${"a".repeat(36)}"`),
            file("r/ai.py", `KEY = "sk-proj-${"b".repeat(40)}"`)
        ]);

        expect(findings).toEqual([
            { path: "r/aws.ts", kind: "AWS access key" },
            { path: "r/key.txt", kind: "private key" },
            { path: "r/gh.ts", kind: "GitHub token" },
            { path: "r/ai.py", kind: "API key (sk-…)" }
        ]);
    });

    it("leaves ordinary code alone", () => {
        expect(
            findSecrets([
                file("r/a.ts", 'const apiKey = process.env.API_KEY;\nconst task = "sk-short";'),
                file("r/b.md", "Set AWS_ACCESS_KEY_ID in your environment.")
            ])
        ).toEqual([]);
    });

    it("scans each file only once", () => {
        const files = [file("r/aws.ts", 'const id = "AKIAABCDEFGHIJKLMNOP";'), file("r/a.ts", "x")];
        const first = findSecrets(files);

        const spy = vi.spyOn(RegExp.prototype, "test");
        expect(findSecrets(files)).toEqual(first);
        expect(spy).not.toHaveBeenCalled();
        spy.mockRestore();
    });
});
