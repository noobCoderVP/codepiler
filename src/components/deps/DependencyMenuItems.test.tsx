// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from "@/components/ui/context-menu";
import { useDepsStore } from "@/store/deps-store";
import { useRepoStore } from "@/store/repo-store";
import { useSelectionStore } from "@/store/selection-store";
import { useToastStore } from "@/store/toast-store";
import DependencyMenuItems from "./DependencyMenuItems";

function openMenu(path: string) {
    render(
        <ContextMenu>
            <ContextMenuTrigger>row</ContextMenuTrigger>
            <ContextMenuContent>
                <DependencyMenuItems path={path} />
            </ContextMenuContent>
        </ContextMenu>
    );
    fireEvent.contextMenu(screen.getByText("row"));
}

afterEach(cleanup);

beforeEach(() => {
    useRepoStore.getState().setRepo([], { "p/b.ts": 100, "p/c.ts": 20, "p/d.ts": 3 });
    useSelectionStore.getState().setInitialSelection(["p/c.ts"]);
    useToastStore.setState({ toasts: [] });
    useDepsStore.setState({
        status: "ready",
        deps: {
            "p/a.ts": { imports: ["p/b.ts", "p/c.ts"], outside: ["react"] },
            "p/b.ts": { imports: ["p/d.ts"], outside: [] },
            "p/c.ts": { imports: [], outside: [] },
            "p/d.ts": { imports: [], outside: [] },
            "p/bad.ts": { error: "Couldn't read the imports in this file." }
        },
        importedBy: { "p/b.ts": ["p/a.ts"], "p/c.ts": ["p/a.ts"], "p/d.ts": ["p/b.ts"] }
    });
});

describe("DependencyMenuItems", () => {
    it("adds a file's imports that aren't selected yet, and undoes just those", () => {
        openMenu("p/a.ts");
        expect(screen.getByText("Add imports 2 levels deep (3)")).toBeTruthy();
        fireEvent.click(screen.getByText("Add its imports (2)"));

        expect([...useSelectionStore.getState().selected].sort()).toEqual(["p/b.ts", "p/c.ts"]);
        const [message] = useToastStore.getState().toasts;
        expect(message.title).toBe("Added 1 file to the prompt");
        expect(message.description).toBe("Its imports · +100 tokens");

        const undo = message.actions![0];
        if ("onClick" in undo) undo.onClick();
        expect([...useSelectionStore.getState().selected]).toEqual(["p/c.ts"]);
    });

    it("adds the files that use a file", () => {
        openMenu("p/d.ts");
        expect(screen.getByText("No imports from this project")).toBeTruthy();
        fireEvent.click(screen.getByText("Add files that use it (1)"));
        expect(useSelectionStore.getState().selected.has("p/b.ts")).toBe(true);
    });

    it("says why a file's imports aren't known", () => {
        openMenu("p/README.md");
        expect(screen.getByText("Imports aren't read in .md files.")).toBeTruthy();
        expect(screen.getByText("No files import it")).toBeTruthy();
        cleanup();

        openMenu("p/bad.ts");
        expect(screen.getByText("Couldn't read the imports in this file.")).toBeTruthy();
    });

    it("waits while the project is read, and tells when reading failed", () => {
        useDepsStore.setState({ status: "scanning" });
        openMenu("p/a.ts");
        expect(screen.getByText("Finding imports…")).toBeTruthy();
        cleanup();

        useDepsStore.setState({ status: "failed" });
        openMenu("p/a.ts");
        expect(screen.getByText(/Couldn't find imports/)).toBeTruthy();
    });
});
