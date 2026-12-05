// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import SavedSessionsModal from "./SavedSessionsModal";
import { useSessionsStore } from "@/store/sessions-store";
import { useRepoStore } from "@/store/repo-store";

const files = [{ path: "repo/a.ts", content: "export {}", size: 9 }];

afterEach(cleanup);

describe("SavedSessionsModal", () => {
    it("pressing Enter on Cancel keeps the session", async () => {
        await useSessionsStore.getState().saveSession({
            name: "Keep me",
            repoName: "repo",
            timestamp: 1,
            selected: [],
            totalTokens: 1,
            files
        });
        const user = userEvent.setup();
        render(<SavedSessionsModal onClose={() => {}} />);

        await user.click(await screen.findByRole("button", { name: "Delete Keep me" }));
        const cancel = await screen.findByRole("button", { name: "Cancel" });
        act(() => cancel.focus());
        await user.keyboard("{Enter}");

        await waitFor(() => expect(screen.queryByText("Delete session?")).toBeNull());
        expect(useSessionsStore.getState().sessions.map((s) => s.name)).toContain("Keep me");
    });

    it("saves once when Enter is pressed repeatedly", async () => {
        useRepoStore.getState().setRepo(files, { "repo/a.ts": 3 });
        const before = useSessionsStore.getState().sessions.length;
        const user = userEvent.setup();
        render(<SavedSessionsModal onClose={() => {}} save={{ totalTokens: 3 }} startOnSave />);

        await user.type(screen.getByPlaceholderText(/Auth refactor/), "Twice{Enter}{Enter}{Enter}");

        await waitFor(() => expect(screen.getByText("Saved!")).toBeTruthy());
        expect(useSessionsStore.getState().sessions.length).toBe(before + 1);
    });
});
