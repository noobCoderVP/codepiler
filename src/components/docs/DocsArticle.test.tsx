// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DocPage, getDocPage } from "@/lib/docs-content";
import DocsArticle from "./DocsArticle";

afterEach(cleanup);

const page = (code?: { language: string; text: string }[]): DocPage => ({
    slug: "test",
    title: "Test page",
    description: "A page for the test.",
    sections: [{ id: "one", heading: "One", body: ["A paragraph."], code }]
});

describe("DocsArticle", () => {
    it("renders a section's code blocks, focusable so the keyboard can scroll them", () => {
        const { container } = render(
            <DocsArticle page={page([{ language: "bash", text: "npx codepiler src" }])} />
        );
        const code = screen.getByText("npx codepiler src");
        expect(code.tagName).toBe("CODE");
        expect(code.className).toBe("language-bash");
        expect(code.parentElement?.tagName).toBe("PRE");
        expect(code.parentElement?.tabIndex).toBe(0);
        expect(container.querySelectorAll("pre")).toHaveLength(1);
    });

    it("renders a section without code as before", () => {
        const { container } = render(<DocsArticle page={page()} />);
        expect(screen.getByText("A paragraph.")).toBeTruthy();
        expect(container.querySelector("pre")).toBeNull();
    });

    it("has the CLI page", () => {
        const cli = getDocPage("cli");
        expect(cli?.sections.some((section) => section.code?.length)).toBe(true);
        render(<DocsArticle page={cli!} />);
        expect(screen.getByText("npx codepiler src -t code-review > prompt.md")).toBeTruthy();
    });
});
