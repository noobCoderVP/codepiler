import { describe, expect, it } from "vitest";
import { fuzzyMatch } from "./fuzzy";

const rank = (query: string, paths: string[]) =>
    paths
        .map((path) => ({ path, match: fuzzyMatch(query, path) }))
        .filter((entry) => entry.match)
        .sort((a, b) => b.match!.score - a.match!.score)
        .map((entry) => entry.path);

describe("fuzzyMatch", () => {
    it("matches characters in order, ignoring case and spaces", () => {
        expect(fuzzyMatch("TdSv", "app/src/todo-service.ts")).not.toBeNull();
        expect(fuzzyMatch("todo serv", "app/src/todo-service.ts")).not.toBeNull();
        expect(fuzzyMatch("vst", "app/src/todo-service.ts")).toBeNull();
    });

    it("returns where each query character matched, for highlighting", () => {
        expect(fuzzyMatch("idx", "app/index.ts")?.positions).toEqual([4, 6, 8]);
    });

    it("matches everything with an empty query", () => {
        expect(fuzzyMatch("  ", "app/a.ts")).toEqual({ score: 0, positions: [] });
    });

    it("ranks matches in the file name above matches spread over folders", () => {
        expect(rank("index", ["app/in/dex/main.ts", "app/src/index.ts"])).toEqual([
            "app/src/index.ts",
            "app/in/dex/main.ts"
        ]);
    });

    it("ranks consecutive and word-start matches higher", () => {
        expect(rank("ts", ["app/types.ts", "app/tests.md"])[0]).toBe("app/types.ts");
        expect(rank("us", ["app/userService.ts", "app/museum.ts"])[0]).toBe("app/userService.ts");
    });

    it("prefers the shorter path among equal matches", () => {
        expect(rank("readme", ["app/docs/README.md", "app/README.md"])[0]).toBe("app/README.md");
    });
});
