import { describe, expect, it } from "vitest";
import { checkNewPath, freePath, projectRoot } from "./file-names";

const paths = ["repo/src/a.ts", "repo/README.md"];

describe("checkNewPath", () => {
    it("puts a valid name inside the project's folder, making folders as needed", () => {
        expect(checkNewPath(" notes/todo.md ", "repo", paths)).toEqual({
            path: "repo/notes/todo.md"
        });
        expect(checkNewPath("x.md", "", paths)).toEqual({ path: "x.md" });
    });

    it("refuses empty, absolute, dotted and backslashed names", () => {
        for (const typed of ["", "  ", "/a.md", "a/", "a//b", "../a", "src/./a", "a\\b"]) {
            expect(checkNewPath(typed, "repo", paths)).toHaveProperty("error");
        }
    });

    it("refuses a name taken by a file or a folder, or under a file", () => {
        expect(checkNewPath("src/a.ts", "repo", paths)).toEqual({
            error: "A file with this name already exists."
        });
        expect(checkNewPath("src", "repo", paths)).toEqual({
            error: "A folder with this name exists."
        });
        expect(checkNewPath("README.md/x", "repo", paths)).toEqual({
            error: "README.md is a file, not a folder."
        });
    });
});

describe("freePath", () => {
    it("numbers a taken name before its extension", () => {
        const taken = new Set(["r/a.ts", "r/a (2).ts", "r/.env", "r/Makefile"]);
        const isTaken = (path: string) => taken.has(path);
        expect(freePath("r/b.ts", isTaken)).toBe("r/b.ts");
        expect(freePath("r/a.ts", isTaken)).toBe("r/a (3).ts");
        expect(freePath("r/.env", isTaken)).toBe("r/.env (2)");
        expect(freePath("r/Makefile", isTaken)).toBe("r/Makefile (2)");
    });
});

describe("projectRoot", () => {
    it("is the folder every file is in, if there is one", () => {
        expect(projectRoot(paths)).toBe("repo");
        expect(projectRoot(["a.md", "repo/b.md"])).toBe("");
        expect(projectRoot([])).toBe("");
    });
});
