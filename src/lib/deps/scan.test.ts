import { describe, expect, it } from "vitest";
import { blankComments, expandUse, scanImports } from "./scan";

const specs = (path: string, code: string) => scanImports(path, code).map((i) => i.spec);

describe("Dart directives", () => {
    it("reads imports, exports and parts including conditional URIs", () => {
        expect(
            specs(
                "main.dart",
                [
                    "import 'widgets/button.dart' as buttons;",
                    'export "api.dart" show Widget;',
                    "part r'model.g.dart';",
                    "import 'stub.dart' if (dart.library.io == 'true') 'io.dart';",
                    "import 'dart:async';",
                    "import 'package:other/other.dart';"
                ].join("\n")
            )
        ).toEqual([
            "widgets/button.dart",
            "api.dart",
            "model.g.dart",
            "stub.dart",
            "io.dart",
            "dart:async",
            "package:other/other.dart"
        ]);
    });

    it("ignores comments, multiline strings and part-of declarations", () => {
        expect(
            specs(
                "part.dart",
                [
                    "// import 'comment.dart';",
                    "/* export 'comment2.dart'; */",
                    "const text = '''\nimport 'string.dart';\n''';",
                    "part of 'library.dart';",
                    "import\n  'real.dart'\n  show Real;",
                    "import 'real.dart';"
                ].join("\n")
            )
        ).toEqual(["real.dart"]);
    });
});

describe("CSS url imports", () => {
    it.each(["css", "scss", "less"])("reads quoted and unquoted URLs in %s", (ext) => {
        expect(
            specs(
                `main.${ext}`,
                [
                    "@import url(theme.css);",
                    "@import URL( ./colors.css ) screen;",
                    '@import url("quoted.css");',
                    "@import url('single.css');",
                    '@import "bare.css";',
                    "@import url(https://example.com/external.css);",
                    "@import url(//example.com/protocol.css);",
                    "/* @import url(hidden.css); */",
                    "// @import url(comment.css);"
                ].join("\n")
            )
        ).toEqual([
            "theme.css",
            "./colors.css",
            "quoted.css",
            "single.css",
            "bare.css",
            "https://example.com/external.css",
            "//example.com/protocol.css"
        ]);
    });
});

describe("blankComments", () => {
    it("blanks comments but keeps strings and line breaks", () => {
        const code = 'a // c\nb = "// s" /* x\ny */ c';
        const clean = blankComments(code, {
            line: ["//"],
            block: ["/*", "*/"],
            quotes: "\"'"
        });
        expect(clean).toBe('a     \nb = "// s"     \n     c');
    });
});

describe("scanImports: JavaScript and TypeScript", () => {
    it("finds every form of import, once each", () => {
        const code = [
            'import React, { useState } from "react";',
            "import type { A } from './types';",
            "import {",
            "    one,",
            "    two",
            '} from "./many";',
            'import "./side-effect.css";',
            'export { x } from "./x";',
            'export * as all from "./all";',
            'const lazy = () => import("./lazy");',
            'const old = require("./old");',
            'const again = require("./old");'
        ].join("\n");
        expect(specs("p/a.ts", code)).toEqual([
            "react",
            "./types",
            "./many",
            "./side-effect.css",
            "./x",
            "./all",
            "./lazy",
            "./old"
        ]);
    });

    it("skips commented-out imports and keeps going past JSX", () => {
        const code = [
            '// import nope from "./nope";',
            '/* import "./block"; */',
            "const C = () => <p>a / b {c / 2} don't</p>;",
            'import later from "./later";',
            "const s = `template ${x}`;",
            "const dynamic = import(`./pages/${name}`);"
        ].join("\n");
        expect(specs("p/a.tsx", code)).toEqual(["./later"]);
    });

    it("ignores property calls such as obj.require()", () => {
        expect(specs("p/a.js", 'loader.require("./x"); exporter.import("./y")')).toEqual([]);
    });

    it("reads the scripts of Vue, Svelte and Astro components", () => {
        const vue =
            '<template><a href="./not-import"/></template>\n<script setup lang="ts">\nimport B from "./B.vue";\n</script>';
        expect(specs("p/A.vue", vue)).toEqual(["./B.vue"]);
        const astro = '---\nimport Layout from "../layouts/Layout.astro";\n---\n<Layout />';
        expect(specs("p/index.astro", astro)).toEqual(["../layouts/Layout.astro"]);
    });
});

describe("scanImports: other languages", () => {
    it("CSS, SCSS and Less", () => {
        const code =
            '@import "base.css";\n@use "sass:math";\n@use "./colors" as c;\n// @import "commented";\n@import url("theme.css");';
        expect(specs("p/a.scss", code)).toEqual(["base.css", "sass:math", "./colors", "theme.css"]);
    });

    it("reads unquoted paths only in indented Sass @import lists", () => {
        const code = [
            "// @import hidden",
            '    @import colors, "base,print,wide", ../mix-ins // trailing comment',
            "@use ignored",
            "@forward ignored"
        ].join("\n");
        expect(specs("p/a.sass", code)).toEqual(["colors", "base,print,wide", "../mix-ins"]);
        for (const ext of ["css", "scss", "less"]) {
            expect(specs(`p/a.${ext}`, code)).toEqual(["base,print,wide"]);
        }
    });

    it("doesn't read media types as Sass paths", () => {
        expect(specs("p/a.sass", '@import "base.css" screen, print')).toEqual(["base.css"]);
    });

    it("HTML scripts and stylesheets", () => {
        const code = [
            '<script type="module" src="./main.ts"></script>',
            '<link rel="stylesheet" href="/style.css">',
            '<link rel="icon" href="/favicon.ico">',
            '<!-- <script src="old.js"></script> -->'
        ].join("\n");
        expect(specs("p/index.html", code)).toEqual(["./main.ts", "/style.css"]);
    });

    it("Python", () => {
        const code = [
            "import os, sys as system",
            "from . import utils, models as m",
            "from ..core.db import (",
            "    connect,",
            "    Session,",
            ")",
            "from pkg.sub import *",
            "# import commented",
            '"""',
            "import in_docstring",
            '"""'
        ].join("\n");
        expect(scanImports("p/a.py", code)).toEqual([
            { spec: "os" },
            { spec: "sys" },
            { spec: ".", names: ["utils", "models"] },
            { spec: "..core.db", names: ["connect", "Session"] },
            { spec: "pkg.sub", names: [] }
        ]);
    });

    it("Go single imports and import blocks", () => {
        const code =
            'package main\nimport "fmt"\nimport (\n\tdb "example.com/app/db"\n\t"example.com/app/api"\n)';
        expect(specs("p/main.go", code).sort()).toEqual(
            ["example.com/app/api", "example.com/app/db", "fmt"].sort()
        );
    });

    it("Rust mod declarations and use paths into the crate", () => {
        const code = [
            "mod config;",
            "pub(crate) mod db;",
            "mod inline { }",
            "use std::io;",
            "use crate::db::{pool::Pool, models};",
            "use super::helpers::*;",
            "fn f<'a>(x: &'a str) {}"
        ].join("\n");
        expect(scanImports("p/src/main.rs", code)).toEqual([
            { spec: "config", kind: "mod" },
            { spec: "db", kind: "mod" },
            { spec: "crate::db::pool::Pool" },
            { spec: "crate::db::models" },
            { spec: "super::helpers" }
        ]);
    });

    it("expands nested use trees", () => {
        expect(expandUse("crate::a::{self, b::{c, d as e}, f}")).toEqual([
            "crate::a",
            "crate::a::b::c",
            "crate::a::b::d",
            "crate::a::f"
        ]);
    });

    it("C and C++ includes", () => {
        const code = '#include <stdio.h>\n#include "util.h"\n// #include "old.h"';
        expect(scanImports("p/a.c", code)).toEqual([
            { spec: "stdio.h", kind: "system" },
            { spec: "util.h" }
        ]);
    });

    it("PHP and Ruby", () => {
        const php =
            "<?php\nrequire_once __DIR__ . '/lib/db.php';\ninclude 'config.php';\n# require 'nope.php';";
        expect(specs("p/a.php", php)).toEqual(["./lib/db.php", "config.php"]);
        const ruby = "require 'json'\nrequire_relative 'helpers'\n# require 'nope'";
        expect(specs("p/a.rb", ruby)).toEqual(["./helpers", "json"]);
    });

    it("finds nothing in files it doesn't read", () => {
        expect(scanImports("p/README.md", 'import x from "./y"')).toEqual([]);
    });
});
