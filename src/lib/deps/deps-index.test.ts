import { describe, expect, it } from "vitest";
import { createDepsIndex, FileDeps } from "./deps-index";
import { collectDeps, invertDeps, patchImportedBy } from "./graph";

/** Reads a project given as path → content; every file is sent, as the client does. */
function read(project: Record<string, string>) {
    const index = createDepsIndex();
    const files = Object.entries(project).map(([path, content]) => ({ path, content }));
    index.setFiles(files, Object.keys(project));
    return { index, ...index.result() };
}

const importsOf = (deps: Record<string, FileDeps>, path: string) => {
    const entry = deps[path];
    if (!entry || "error" in entry) throw new Error(`no imports for ${path}`);
    return entry;
};

describe("JavaScript and TypeScript", () => {
    it("resolves relative imports, extensions, index files and .js written for .ts", () => {
        const { deps } = read({
            "app/src/main.ts": [
                'import { a } from "./a";',
                'import b from "./lib";',
                'import c from "./c.js";',
                'import data from "../data.json";',
                'import "./styles.css";',
                'import React from "react";',
                'import gone from "./missing";'
            ].join("\n"),
            "app/src/a.tsx": "",
            "app/src/lib/index.ts": "",
            "app/src/c.ts": "",
            "app/data.json": "{}",
            "app/src/styles.css": ""
        });
        expect(importsOf(deps, "app/src/main.ts")).toEqual({
            imports: [
                "app/src/a.tsx",
                "app/src/lib/index.ts",
                "app/src/c.ts",
                "app/data.json",
                "app/src/styles.css"
            ],
            outside: ["react", "./missing"]
        });
    });

    it("follows tsconfig path aliases and baseUrl, comments and trailing commas allowed", () => {
        const { deps, configErrors } = read({
            "app/tsconfig.json": [
                "{",
                "  // aliases",
                '  "compilerOptions": {',
                '    "baseUrl": ".",',
                '    "paths": { "@/*": ["./src/*"], "#config": ["./config/index.ts"], },',
                "  },",
                "}"
            ].join("\n"),
            "app/src/page.tsx":
                'import { x } from "@/lib/x";\nimport cfg from "#config";\nimport y from "src/y";',
            "app/src/lib/x.ts": "",
            "app/src/y.ts": "",
            "app/config/index.ts": ""
        });
        expect(configErrors).toEqual([]);
        expect(importsOf(deps, "app/src/page.tsx").imports).toEqual([
            "app/src/lib/x.ts",
            "app/config/index.ts",
            "app/src/y.ts"
        ]);
    });

    it("uses aliases from a config it extends, and from tsconfig.app.json beside it", () => {
        const { deps } = read({
            "app/tsconfig.base.json":
                '{ "compilerOptions": { "paths": { "~/*": ["./shared/*"] } } }',
            "app/web/tsconfig.json": '{ "extends": "../tsconfig.base.json" }',
            "app/web/tsconfig.app.json":
                '{ "compilerOptions": { "paths": { "@/*": ["./src/*"] } } }',
            "app/web/src/main.ts": 'import a from "~/a";\nimport b from "@/b";',
            "app/shared/a.ts": "",
            "app/web/src/b.ts": ""
        });
        expect(importsOf(deps, "app/web/src/main.ts").imports).toEqual([
            "app/shared/a.ts",
            "app/web/src/b.ts"
        ]);
    });

    it("reports a tsconfig it can't read, and still reads the rest", () => {
        const { deps, configErrors } = read({
            "app/tsconfig.json": '{ "compilerOptions": { ',
            "app/main.ts": 'import "./a";',
            "app/a.ts": ""
        });
        expect(configErrors).toEqual(["app/tsconfig.json"]);
        expect(importsOf(deps, "app/main.ts").imports).toEqual(["app/a.ts"]);
    });

    it("resolves a monorepo package by its name", () => {
        const { deps } = read({
            "repo/packages/ui/package.json": '{ "name": "@acme/ui", "main": "dist/index.js" }',
            "repo/packages/ui/src/index.ts": "",
            "repo/packages/ui/src/button.tsx": "",
            "repo/apps/web/page.tsx":
                'import { Ui } from "@acme/ui";\nimport B from "@acme/ui/button";'
        });
        expect(importsOf(deps, "repo/apps/web/page.tsx").imports).toEqual([
            "repo/packages/ui/src/index.ts",
            "repo/packages/ui/src/button.tsx"
        ]);
    });
});

describe("other languages", () => {
    it("CSS and Sass partials", () => {
        const { deps } = read({
            "s/styles/main.scss": '@use "colors";\n@import "base.css";\n@use "sass:math";',
            "s/styles/_colors.scss": "",
            "s/styles/base.css": ""
        });
        expect(importsOf(deps, "s/styles/main.scss")).toEqual({
            imports: ["s/styles/_colors.scss", "s/styles/base.css"],
            outside: ["sass:math"]
        });
    });

    it("follows dependencies in indented Sass files", () => {
        const { deps } = read({
            "s/styles/main.sass": '@use "colors"\n@forward "spacing"\n@use "sass:math"',
            "s/styles/_colors.sass": "",
            "s/styles/_spacing.sass": ""
        });
        expect(importsOf(deps, "s/styles/main.sass")).toEqual({
            imports: ["s/styles/_colors.sass", "s/styles/_spacing.sass"],
            outside: ["sass:math"]
        });
    });

    it("follows a Sass folder's index and its unquoted partial import", () => {
        const { deps } = read({
            "s/main.sass": '@use "theme"\n@forward "mixins"',
            "s/theme/_index.sass": "@import colors",
            "s/theme/_colors.sass": "",
            "s/mixins/index.sass": ""
        });
        expect(importsOf(deps, "s/main.sass").imports).toEqual([
            "s/theme/_index.sass",
            "s/mixins/index.sass"
        ]);
        expect(importsOf(deps, "s/theme/_index.sass").imports).toEqual(["s/theme/_colors.sass"]);
    });

    it("HTML, including root paths served from public/", () => {
        const { deps } = read({
            "site/index.html":
                '<script src="./src/main.js"></script><link rel="stylesheet" href="/app.css"><script src="https://cdn.x/y.js"></script>',
            "site/src/main.js": "",
            "site/public/app.css": ""
        });
        expect(importsOf(deps, "site/index.html").imports).toEqual([
            "site/src/main.js",
            "site/public/app.css"
        ]);
    });

    it("Python packages, relative imports and submodules", () => {
        const { deps } = read({
            "py/app/__init__.py": "",
            "py/app/main.py":
                "import os\nfrom app.models import user\nfrom . import utils\nfrom .services.mail import send",
            "py/app/models/__init__.py": "",
            "py/app/models/user.py": "",
            "py/app/utils.py": "",
            "py/app/services/mail.py": ""
        });
        expect(importsOf(deps, "py/app/main.py")).toEqual({
            imports: [
                "py/app/models/__init__.py",
                "py/app/models/user.py",
                "py/app/utils.py",
                "py/app/services/mail.py"
            ],
            outside: ["os"]
        });
    });

    it("Go: an import is every non-test file of the package's folder", () => {
        const { deps } = read({
            "svc/go.mod": "module example.com/svc\n\ngo 1.22",
            "svc/main.go": 'import (\n\t"fmt"\n\t"example.com/svc/internal/db"\n)',
            "svc/internal/db/db.go": "",
            "svc/internal/db/pool.go": "",
            "svc/internal/db/db_test.go": ""
        });
        expect(importsOf(deps, "svc/main.go")).toEqual({
            imports: ["svc/internal/db/db.go", "svc/internal/db/pool.go"],
            outside: ["fmt"]
        });
    });

    it("Rust modules and use paths", () => {
        const { deps } = read({
            "rs/Cargo.toml": "",
            "rs/src/main.rs": "mod db;\nmod config;\nuse crate::db::pool::Pool;",
            "rs/src/db/mod.rs": "pub mod pool;\nuse super::config::Settings;",
            "rs/src/db/pool.rs": "use crate::Thing;",
            "rs/src/config.rs": ""
        });
        expect(importsOf(deps, "rs/src/main.rs").imports).toEqual([
            "rs/src/db/mod.rs",
            "rs/src/config.rs",
            "rs/src/db/pool.rs"
        ]);
        expect(importsOf(deps, "rs/src/db/mod.rs").imports).toEqual([
            "rs/src/db/pool.rs",
            "rs/src/config.rs"
        ]);
        expect(importsOf(deps, "rs/src/db/pool.rs").imports).toEqual(["rs/src/main.rs"]);
    });

    it("C includes beside the file and in include/ folders above it", () => {
        const { deps } = read({
            "c/include/lib.h": "",
            "c/src/util.h": "",
            "c/src/main.c": '#include <stdio.h>\n#include "util.h"\n#include "lib.h"'
        });
        expect(importsOf(deps, "c/src/main.c")).toEqual({
            imports: ["c/src/util.h", "c/include/lib.h"],
            outside: ["stdio.h"]
        });
    });

    it("PHP and Ruby", () => {
        const { deps } = read({
            "w/public/index.php": "<?php require __DIR__ . '/../src/db.php';",
            "w/src/db.php": "",
            "w/app.rb": "require 'json'\nrequire_relative 'lib/helpers'\nrequire 'tasks'",
            "w/lib/helpers.rb": "",
            "w/lib/tasks.rb": ""
        });
        expect(importsOf(deps, "w/public/index.php").imports).toEqual(["w/src/db.php"]);
        expect(importsOf(deps, "w/app.rb")).toEqual({
            imports: ["w/lib/helpers.rb", "w/lib/tasks.rb"],
            outside: ["json"]
        });
    });
});

describe("keeping up with changes", () => {
    it("rescans an edited file and resolves again when files are added or removed", () => {
        const { index } = read({ "p/a.ts": 'import "./b";', "p/c.ts": "" });
        expect(importsOf(index.result().deps, "p/a.ts").outside).toEqual(["./b"]);

        index.update([{ path: "p/b.ts", content: "" }], ["p/a.ts", "p/b.ts", "p/c.ts"]);
        expect(importsOf(index.result().deps, "p/a.ts").imports).toEqual(["p/b.ts"]);

        index.update([{ path: "p/a.ts", content: 'import "./c";' }], null);
        expect(importsOf(index.result().deps, "p/a.ts").imports).toEqual(["p/c.ts"]);

        index.update([], ["p/b.ts"]);
        expect(index.result().deps).toEqual({ "p/b.ts": { imports: [], outside: [] } });
    });

    it("leaves out files it doesn't read", () => {
        const { deps } = read({ "p/README.md": "", "p/a.ts": "" });
        expect(Object.keys(deps)).toEqual(["p/a.ts"]);
    });
});

describe("graph", () => {
    const deps: Record<string, FileDeps> = {
        a: { imports: ["b", "c"], outside: [] },
        b: { imports: ["d", "a"], outside: [] },
        c: { imports: ["d"], outside: [] },
        d: { imports: [], outside: [] },
        e: { error: "x" }
    };
    const next = (p: string) => {
        const e = deps[p];
        return e && !("error" in e) ? e.imports : [];
    };

    it("inverts imports into importers", () => {
        expect(invertDeps(deps)).toEqual({ a: ["b"], b: ["a"], c: ["a"], d: ["b", "c"] });
    });

    it("patches importers after an edit, copying only what changed", () => {
        const importedBy = invertDeps(deps);
        const patched = patchImportedBy(importedBy, deps, {
            b: { imports: ["c", "a"], outside: [] }
        });
        expect(patched).toEqual({ a: ["b"], b: ["a"], c: ["a", "b"], d: ["c"] });
        expect(patched.a).toBe(importedBy.a);
        expect(patched).toEqual(invertDeps({ ...deps, b: { imports: ["c", "a"], outside: [] } }));
    });

    it("collects files level by level, without the start, through cycles", () => {
        expect(collectDeps(next, "a", 1)).toEqual(["b", "c"]);
        expect(collectDeps(next, "a", 2)).toEqual(["b", "c", "d"]);
        expect(collectDeps(next, "d", 2)).toEqual([]);
    });
});
