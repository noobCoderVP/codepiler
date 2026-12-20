// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { compileDoc, getDoc, parseDoc } from "@/lib/docs";
import DocsPage from "./DocsPage";

afterEach(cleanup);

const source = `---
title: Test page
description: A page for the test.
order: 1
---

## First steps

Read [the CLI page](/docs/cli) or [GitHub](https://github.com).

\`\`\`bash
npx codepiler src
\`\`\`

<Faq>

<FaqItem question="Does it work?">

Yes, with \`inline code\`.

</FaqItem>

</Faq>
`;

async function renderDoc(doc = parseDoc("test.mdx", source)) {
    const Content = await compileDoc(doc.body);
    return render(<DocsPage doc={doc} Content={Content} />);
}

describe("DocsPage", () => {
    it("renders the title, description and headings with ids for links", async () => {
        await renderDoc();
        expect(screen.getByRole("heading", { level: 1, name: "Test page" })).toBeTruthy();
        expect(screen.getByText("A page for the test.")).toBeTruthy();
        expect(screen.getByRole("heading", { level: 2, name: "First steps" }).id).toBe(
            "first-steps"
        );
    });

    it("renders code blocks focusable, so the keyboard can scroll them", async () => {
        const { container } = await renderDoc();
        const code = screen.getByText("npx codepiler src");
        expect(code.tagName).toBe("CODE");
        expect(code.className).toContain("language-bash");
        expect(code.parentElement?.tagName).toBe("PRE");
        expect(code.parentElement?.tabIndex).toBe(0);
        expect(container.querySelectorAll("pre")).toHaveLength(1);
    });

    it("renders links and the FAQ", async () => {
        await renderDoc();
        expect(screen.getByRole("link", { name: "the CLI page" }).getAttribute("href")).toBe(
            "/docs/cli"
        );
        expect(screen.getByRole("link", { name: "GitHub" }).getAttribute("href")).toBe(
            "https://github.com"
        );
        expect(screen.getByRole("heading", { level: 2, name: "FAQ" })).toBeTruthy();
        expect(screen.getByRole("heading", { level: 3, name: "Does it work?" })).toBeTruthy();
        expect(screen.getByText("inline code").tagName).toBe("CODE");
    });

    it("links to the page's file on GitHub for editing", async () => {
        await renderDoc();
        expect(
            screen.getByRole("link", { name: "Edit this page on GitHub" }).getAttribute("href")
        ).toBe("https://github.com/noobcodervp/codepiler/edit/master/content/docs/test.mdx");
    });

    it("renders the CLI page", async () => {
        await renderDoc(getDoc("cli")!);
        expect(screen.getByText("npx codepiler src -t code-review > prompt.md")).toBeTruthy();
    });
});
