// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useRepoStore } from "@/store/repo-store";
import MarkdownPreview from "./MarkdownPreview";

describe("MarkdownPreview", () => {
    // A README can hold any HTML. If the frame could run scripts, or share the app's origin,
    // a malicious file could read the imported project.
    it("renders the file in a frame that can't run scripts or reach the app", async () => {
        const content = "# Title\n\n<script>parent.document.title = 'owned'</script>";
        useRepoStore.setState({ files: [{ path: "README.md", content, size: content.length }] });

        render(<MarkdownPreview path="README.md" />);
        const frame = await screen.findByTitle("Preview of README.md");

        const sandbox = frame.getAttribute("sandbox")!.split(/\s+/);
        expect(sandbox).not.toContain("allow-scripts");
        expect(sandbox).not.toContain("allow-same-origin");
        expect(frame.getAttribute("srcdoc")).toContain("<h1>Title</h1>");
    });
});
