import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { compileDoc, docHref, getDoc, listDocs, parseDoc } from "./docs";

const page = (meta: string, body = "## Hello\n\nText.\n") => `---\n${meta}\n---\n\n${body}`;

describe("parseDoc", () => {
    it("reads the frontmatter and keeps the rest as the body", () => {
        const doc = parseDoc("cli.mdx", page('title: CLI\ndescription: "Use it: here."\norder: 2'));
        expect(doc).toEqual({
            slug: "cli",
            file: "content/docs/cli.mdx",
            title: "CLI",
            description: "Use it: here.",
            order: 2,
            body: "\n## Hello\n\nText.\n"
        });
    });

    it("serves index.mdx at /docs", () => {
        const doc = parseDoc("index.mdx", page("title: A\ndescription: B\norder: 1"));
        expect(doc.slug).toBe("");
        expect(docHref(doc.slug)).toBe("/docs");
        expect(docHref("cli")).toBe("/docs/cli");
    });

    it("encodes file names that aren't plain URL text", () => {
        expect(docHref('a "b"<c>')).toBe("/docs/a%20%22b%22%3Cc%3E");
    });

    it("reads Windows line endings", () => {
        const source = "---\r\ntitle: A\r\ndescription: B\r\norder: 1\r\n---\r\nBody";
        expect(parseDoc("a.mdx", source).body).toBe("Body");
    });

    it("names the file when the frontmatter is missing or incomplete", () => {
        expect(() => parseDoc("a.mdx", "## No frontmatter")).toThrow(
            "content/docs/a.mdx: missing frontmatter"
        );
        expect(() => parseDoc("a.mdx", page("description: B\norder: 1"))).toThrow(
            "content/docs/a.mdx: missing title"
        );
        expect(() => parseDoc("a.mdx", page("title: A\norder: 1"))).toThrow("missing description");
        expect(() => parseDoc("a.mdx", page("title: A\ndescription: B\norder: first"))).toThrow(
            "order must be a number"
        );
        expect(() => parseDoc("a.mdx", page(""))).toThrow("missing title");
    });
});

describe("listDocs", () => {
    let dir = "";
    afterEach(() => rmSync(dir, { recursive: true, force: true }));

    it("lists only .mdx files, in order", () => {
        dir = mkdtempSync(path.join(tmpdir(), "docs-"));
        writeFileSync(path.join(dir, "b.mdx"), page("title: B\ndescription: x\norder: 2"));
        writeFileSync(path.join(dir, "a.mdx"), page("title: A\ndescription: x\norder: 3"));
        writeFileSync(path.join(dir, "index.mdx"), page("title: Start\ndescription: x\norder: 1"));
        writeFileSync(path.join(dir, "notes.txt"), "not a page");
        mkdirSync(path.join(dir, "images"));

        const docs = listDocs(dir);
        expect(docs.map((doc) => doc.title)).toEqual(["Start", "B", "A"]);
        expect(getDoc("", docs)?.title).toBe("Start");
        expect(getDoc("b", docs)?.title).toBe("B");
        expect(getDoc("missing", docs)).toBeNull();
    });
});

describe("the docs in content/docs", () => {
    const docs = listDocs();

    it("start with the getting started page and have unique orders", () => {
        expect(docs[0].slug).toBe("");
        expect(new Set(docs.map((doc) => doc.order)).size).toBe(docs.length);
    });

    it("all compile", async () => {
        for (const doc of docs) {
            await expect(compileDoc(doc.body), doc.file).resolves.toBeTypeOf("function");
        }
    });
});
