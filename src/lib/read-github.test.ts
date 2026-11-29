import { describe, expect, it } from "vitest";
import { isGitHubLink, parseGitHubUrl } from "./read-github";

describe("parseGitHubUrl", () => {
    it("accepts the common ways of writing a repository", () => {
        const expected = { owner: "vercel", repo: "next.js", ref: null };

        expect(parseGitHubUrl("vercel/next.js")).toEqual(expected);
        expect(parseGitHubUrl("github.com/vercel/next.js")).toEqual(expected);
        expect(parseGitHubUrl("https://github.com/vercel/next.js/")).toEqual(expected);
        expect(parseGitHubUrl("https://github.com/vercel/next.js.git")).toEqual(expected);
        expect(parseGitHubUrl(" https://www.github.com/vercel/next.js?tab=readme ")).toEqual(
            expected
        );
    });

    it("reads a branch from a /tree/ link", () => {
        expect(parseGitHubUrl("https://github.com/a/b/tree/release/v2")).toEqual({
            owner: "a",
            repo: "b",
            ref: "release/v2"
        });
    });

    it("rejects anything else", () => {
        expect(parseGitHubUrl("")).toBeNull();
        expect(parseGitHubUrl("just-a-name")).toBeNull();
        expect(parseGitHubUrl("https://gitlab.com/a/b")).toBeNull();
        expect(parseGitHubUrl("https://github.com/a/b/blob/main/x.ts")).toBeNull();
    });
});

describe("isGitHubLink", () => {
    it("needs github.com, so arbitrary pasted text doesn't start an import", () => {
        expect(isGitHubLink("https://github.com/vercel/next.js")).toBe(true);
        expect(isGitHubLink("vercel/next.js")).toBe(false);
        expect(isGitHubLink("see https://github.com/a/b for details")).toBe(false);
    });
});
