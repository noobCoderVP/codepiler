import { describe, expect, it } from "vitest";
import { findDependencies } from "./find-deps";

const project = [
    { path: "repo/src/a.ts", content: 'import { b } from "./b";' },
    { path: "repo/src/b.ts", content: 'import { c } from "./c";\nexport const b = 1;' },
    { path: "repo/src/c.ts", content: "export const c = 1;" },
    { path: "repo/src/d.ts", content: 'import "./a";' },
    { path: "repo/README.md", content: "# repo" }
];

describe("findDependencies", () => {
    it("follows imports to the depth asked, nearest first", () => {
        const imports = (depth: number) =>
            findDependencies(project, ["repo/src/a.ts"], { depth, direction: "imports" });
        expect(imports(1)).toEqual(["repo/src/b.ts"]);
        expect(imports(2)).toEqual(["repo/src/b.ts", "repo/src/c.ts"]);
    });

    it("follows importers", () => {
        expect(
            findDependencies(project, ["repo/src/c.ts"], { depth: 2, direction: "importedBy" })
        ).toEqual(["repo/src/b.ts", "repo/src/a.ts"]);
    });

    it("merges several start files without duplicates or the start files", () => {
        expect(
            findDependencies(project, ["repo/src/d.ts", "repo/src/a.ts"], {
                depth: 3,
                direction: "imports"
            })
        ).toEqual(["repo/src/b.ts", "repo/src/c.ts"]);
    });

    it("follows a tsconfig path alias", () => {
        const files = [
            {
                path: "repo/tsconfig.json",
                content: '{ "compilerOptions": { "paths": { "@/*": ["./src/*"] } } }'
            },
            { path: "repo/src/main.ts", content: 'import { x } from "@/lib/x";' },
            { path: "repo/src/lib/x.ts", content: "export const x = 1;" }
        ];
        expect(
            findDependencies(files, ["repo/src/main.ts"], { depth: 1, direction: "imports" })
        ).toEqual(["repo/src/lib/x.ts"]);
    });

    it("doesn't throw on a file whose imports can't be read", () => {
        const files = [{ path: "repo/src/odd.ts", content: 'import "' }, ...project];
        expect(() =>
            findDependencies(files, ["repo/src/odd.ts"], { depth: 1, direction: "imports" })
        ).not.toThrow();
    });
});
