import { describe, expect, it } from "vitest";
import { normalizePath, withoutRoot, withRoot } from "./paths";

describe("paths", () => {
    it("adds and removes the root", () => {
        expect(withRoot("src/a.ts", "project")).toBe("project/src/a.ts");
        expect(withoutRoot("project/src/a.ts", "project")).toBe("src/a.ts");
    });

    it("leaves a file named like the root alone", () => {
        expect(withoutRoot("project", "project")).toBe("project");
        expect(withoutRoot("projects/a.ts", "project")).toBe("projects/a.ts");
        expect(withoutRoot(withRoot("project", "project"), "project")).toBe("project");
    });

    it("takes Windows-style and ./ paths", () => {
        expect(withRoot("src\\lib\\a.ts", "p")).toBe("p/src/lib/a.ts");
        expect(normalizePath("./src/")).toBe("src");
    });
});
