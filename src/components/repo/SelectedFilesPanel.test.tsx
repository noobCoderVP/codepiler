// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import SelectedFilesPanel from "./SelectedFilesPanel";
import { useRepoStore } from "@/store/repo-store";
import { useSelectionStore } from "@/store/selection-store";

afterEach(() => {
    cleanup();
    useSelectionStore.setState(useSelectionStore.getInitialState());
    useRepoStore.setState(useRepoStore.getInitialState());
});

describe("SelectedFilesPanel", () => {
    it("keeps the toggle linked to the list as the keyboard opens and closes it", async () => {
        const user = userEvent.setup();
        const path = "repo/a.ts";
        useRepoStore.getState().setRepo([{ path, content: "export {}", size: 9 }], { [path]: 3 });
        useSelectionStore.getState().setInitialSelection([path]);
        render(<SelectedFilesPanel />);

        const toggle = screen.getByRole("button", { name: /Show/, expanded: false });
        const list = document.getElementById(toggle.getAttribute("aria-controls")!);
        expect(list?.hidden).toBe(true);

        await user.tab();
        expect(document.activeElement).toBe(toggle);
        await user.keyboard("{Enter}");
        expect(screen.getByRole("button", { name: /Hide/, expanded: true })).toBe(toggle);
        expect(list?.hidden).toBe(false);
        expect(list?.contains(screen.getByRole("button", { name: "a.ts" }))).toBe(true);

        await user.keyboard(" ");
        expect(screen.getByRole("button", { name: /Show/, expanded: false })).toBe(toggle);
        expect(list?.hidden).toBe(true);
        expect(toggle.getAttribute("aria-controls")).toBe(list?.id);
    });
});
