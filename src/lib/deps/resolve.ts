import { depLanguage } from "./languages";
import { baseName, dirOf, joinPath, Project, TsOptions } from "./project";
import { RawImport } from "./scan";

const JS_EXTENSIONS = [
    ".ts",
    ".tsx",
    ".d.ts",
    ".js",
    ".jsx",
    ".mjs",
    ".cjs",
    ".mts",
    ".cts",
    ".vue",
    ".svelte",
    ".astro",
    ".json"
];
// TypeScript lets `./x.js` name x.ts, the file it compiles to x.js
const TS_FOR_JS: Record<string, string[]> = {
    ".js": [".ts", ".tsx"],
    ".jsx": [".tsx"],
    ".mjs": [".mts"],
    ".cjs": [".cts"]
};
const CSS_EXTENSIONS = [".scss", ".sass", ".css", ".less"];

/** Paths are `<project folder>/…`; root-relative imports start there. */
const rootOf = (path: string) => (path.includes("/") ? path.slice(0, path.indexOf("/")) : "");
const hasScheme = (spec: string) => /^([a-z][\w+.-]*:|\/\/)/i.test(spec);
// "./x.svg?raw" is ./x.svg; a leading # is a Node subpath import such as "#config"
const withoutQuery = (spec: string) => spec.replace(/(?<=.)[?#].*$/, "");

function first<T>(items: T[], find: (item: T) => string | null): string | null {
    for (const item of items) {
        const found = find(item);
        if (found) return found;
    }
    return null;
}

/** The folder-by-folder walk up from `dir` to the top, `dir` first. */
function ancestors(dir: string): string[] {
    const dirs = [dir];
    while (dir.includes("/")) {
        dir = dirOf(dir);
        dirs.push(dir);
    }
    return dirs;
}

function jsFile(project: Project, base: string | null): string | null {
    if (base === null) return null;
    const { paths } = project;
    if (paths.has(base)) return base;
    const extension = /\.[mc]?jsx?$/.exec(base)?.[0];
    if (extension) {
        const stem = base.slice(0, -extension.length);
        const ts = first(TS_FOR_JS[extension], (ext) =>
            paths.has(stem + ext) ? stem + ext : null
        );
        if (ts) return ts;
    }
    return (
        first(JS_EXTENSIONS, (ext) => (paths.has(base + ext) ? base + ext : null)) ??
        first(JS_EXTENSIONS, (ext) =>
            paths.has(`${base}/index${ext}`) ? `${base}/index${ext}` : null
        )
    );
}

function nearestTsOptions(project: Project, from: string): TsOptions | null {
    const dir = dirOf(from);
    let options = project.nearestTsOptions.get(dir);
    if (options === undefined) {
        const found = first(ancestors(dir), (d) => (project.tsOptions.has(d) ? d : null));
        options = found === null ? null : project.tsOptions.get(found)!;
        project.nearestTsOptions.set(dir, options);
    }
    return options;
}

function resolveJs(project: Project, from: string, rawSpec: string): string | null {
    const spec = withoutQuery(rawSpec);
    if (!spec || hasScheme(spec)) return null;
    if (spec.startsWith(".")) return jsFile(project, joinPath(dirOf(from), spec));
    if (spec.startsWith("/")) return jsFile(project, joinPath(rootOf(from), spec));

    const options = nearestTsOptions(project, from);
    if (options) {
        for (const alias of options.aliases) {
            const matches = alias.wildcard
                ? spec.startsWith(alias.prefix) &&
                  spec.endsWith(alias.suffix) &&
                  spec.length >= alias.prefix.length + alias.suffix.length
                : spec === alias.prefix;
            if (!matches) continue;
            const middle = spec.slice(alias.prefix.length, spec.length - alias.suffix.length);
            const found = first(alias.targets, (target) =>
                jsFile(project, alias.wildcard ? target.replace("*", middle) : target)
            );
            if (found) return found;
        }
        if (options.baseUrl) {
            const found = jsFile(project, joinPath(options.baseUrl, spec));
            if (found) return found;
        }
    }

    // a package of this monorepo, imported by its name
    const name = spec
        .split("/")
        .slice(0, spec.startsWith("@") ? 2 : 1)
        .join("/");
    const pkg = project.packages.get(name);
    if (!pkg) return null;
    const subpath = spec.slice(name.length + 1);
    if (subpath) {
        return (
            jsFile(project, joinPath(pkg.dir, subpath)) ??
            jsFile(project, joinPath(pkg.dir, `src/${subpath}`))
        );
    }
    return (
        first(pkg.entries, (entry) => jsFile(project, joinPath(pkg.dir, entry))) ??
        jsFile(project, `${pkg.dir}/src/index`) ??
        jsFile(project, `${pkg.dir}/index`)
    );
}

function cssFile(project: Project, base: string | null): string | null {
    if (base === null) return null;
    const dir = dirOf(base);
    const name = baseName(base);
    const candidates = [
        base,
        ...CSS_EXTENSIONS.map((ext) => base + ext),
        // Sass partials: @use "colors" is _colors.scss
        ...CSS_EXTENSIONS.map((ext) => `${dir}/_${name}${ext}`),
        `${base}/_index.scss`,
        `${base}/index.scss`,
        `${base}/_index.sass`,
        `${base}/index.sass`,
        `${base}/index.css`
    ];
    return first(candidates, (path) => (project.paths.has(path) ? path : null));
}

function resolveCss(project: Project, from: string, rawSpec: string): string | null {
    const spec = withoutQuery(rawSpec);
    if (!spec || hasScheme(spec) || spec.startsWith("~")) return null;
    if (spec.startsWith("/")) return cssFile(project, joinPath(rootOf(from), spec));
    // CSS and Sass read a bare name as a file beside this one before anything else
    return cssFile(project, joinPath(dirOf(from), spec)) ?? resolveJs(project, from, spec);
}

function resolveHtml(project: Project, from: string, rawSpec: string): string | null {
    const spec = withoutQuery(rawSpec);
    if (!spec || hasScheme(spec)) return null;
    const root = rootOf(from);
    const candidates = spec.startsWith("/")
        ? // frameworks serve public/ at the site's root
          [joinPath(root, spec), joinPath(`${root}/public`, spec)]
        : [joinPath(dirOf(from), spec)];
    return first(candidates, (path) => (path && project.paths.has(path) ? path : null));
}

function pythonModule(project: Project, base: string | null, parts: string[]): string | null {
    if (base === null || parts.length === 0) return null;
    const path = [base, ...parts].filter(Boolean).join("/");
    return first([`${path}.py`, `${path}.pyi`, `${path}/__init__.py`], (p) =>
        project.paths.has(p) ? p : null
    );
}

function resolvePython(project: Project, from: string, item: RawImport): string[] {
    const dots = /^\.*/.exec(item.spec)![0].length;
    const rest = item.spec.slice(dots);
    const parts = rest ? rest.split(".") : [];
    const names = item.names ?? [];

    // `from x import y`: x is a module, and y may be a module inside it
    const inRoot = (root: string | null) =>
        [
            pythonModule(project, root, parts),
            ...names.map((name) => pythonModule(project, root, [...parts, name]))
        ].filter((path): path is string => path !== null);

    if (dots > 0) {
        // one dot is this file's package, each more one package up
        let base: string | null = dirOf(from);
        for (let i = 1; i < dots && base !== null; i++)
            base = base.includes("/") ? dirOf(base) : null;
        return inRoot(base);
    }

    // the folder holding the top package of this file, then the usual source roots
    let top = dirOf(from);
    while (top.includes("/") && project.paths.has(`${top}/__init__.py`)) top = dirOf(top);
    const root = rootOf(from);
    const roots = [...new Set([top, root, `${root}/src`, dirOf(from)])];
    for (const candidate of roots) {
        const found = inRoot(candidate);
        if (found.length > 0) return found;
    }
    return [];
}

function resolveGo(project: Project, spec: string): string[] {
    const goModule = project.goModules.find(
        (m) => spec === m.module || spec.startsWith(`${m.module}/`)
    );
    if (!goModule) return [];
    const dir = [goModule.dir, spec.slice(goModule.module.length + 1)].filter(Boolean).join("/");
    // a Go import names a package: every file of its folder, tests aside
    return (project.filesInDir.get(dir) ?? []).filter(
        (path) => path.endsWith(".go") && !path.endsWith("_test.go")
    );
}

function resolveRust(project: Project, from: string, item: RawImport): string | null {
    const crate = first(ancestors(dirOf(from)), (dir) => (project.crates.has(dir) ? dir : null));
    const crateSrc = crate !== null ? `${crate}/src` : null;
    const has = (path: string) => (project.paths.has(path) ? path : null);
    // the folder of a module's children: src/a.rs and src/a/mod.rs both keep theirs in src/a
    const name = baseName(from);
    const ownDir = ["main.rs", "lib.rs", "mod.rs"].includes(name)
        ? dirOf(from)
        : `${dirOf(from)}/${name.replace(/\.rs$/, "")}`;
    const moduleFile = (dir: string) =>
        has(`${dir}.rs`) ??
        has(`${dir}/mod.rs`) ??
        (dir === crateSrc ? (has(`${dir}/lib.rs`) ?? has(`${dir}/main.rs`)) : null);

    if (item.kind === "mod")
        return has(`${ownDir}/${item.spec}.rs`) ?? has(`${ownDir}/${item.spec}/mod.rs`);

    const segments = item.spec.split("::");
    let base: string;
    if (segments[0] === "crate") {
        if (crateSrc === null) return null;
        base = crateSrc;
        segments.shift();
    } else if (segments[0] === "self") {
        base = ownDir;
        segments.shift();
    } else {
        base = ownDir;
        while (segments[0] === "super") {
            base = dirOf(base);
            segments.shift();
        }
    }
    // `use crate::a::b::Thing`: the longest part of the path that is a file is the module
    for (let length = segments.length; length >= 0; length--) {
        const found = moduleFile([base, ...segments.slice(0, length)].join("/"));
        if (found) return found;
    }
    return null;
}

function resolveC(project: Project, from: string, spec: string): string | null {
    // beside the file, then in each folder above it and its include/ and src/ folders
    return first(ancestors(dirOf(from)), (dir) =>
        first([dir, `${dir}/include`, `${dir}/src`], (folder) => {
            const path = joinPath(folder, spec);
            return path && project.paths.has(path) ? path : null;
        })
    );
}

function resolvePhpOrRuby(project: Project, from: string, spec: string, ruby: boolean) {
    const root = rootOf(from);
    const candidates = spec.startsWith(".")
        ? [joinPath(dirOf(from), spec)]
        : ruby
          ? [joinPath(`${root}/lib`, spec), joinPath(root, spec)]
          : [joinPath(dirOf(from), spec), joinPath(root, spec)];
    return first(candidates, (path) => {
        if (!path) return null;
        if (project.paths.has(path)) return path;
        return ruby && project.paths.has(`${path}.rb`) ? `${path}.rb` : null;
    });
}

/** The project files an import refers to: empty when it is to something outside the project. */
export function resolveImport(project: Project, from: string, item: RawImport): string[] {
    const one = (path: string | null) => (path ? [path] : []);
    switch (depLanguage(from)) {
        case "js":
            return one(resolveJs(project, from, item.spec));
        case "css":
            return one(resolveCss(project, from, item.spec));
        case "html":
            return one(resolveHtml(project, from, item.spec));
        case "python":
            return resolvePython(project, from, item);
        case "go":
            return resolveGo(project, item.spec);
        case "rust":
            return one(resolveRust(project, from, item));
        case "c":
            return one(resolveC(project, from, item.spec));
        case "php":
            return one(resolvePhpOrRuby(project, from, item.spec, false));
        case "ruby":
            return one(resolvePhpOrRuby(project, from, item.spec, true));
        case "dart": {
            if (hasScheme(item.spec) || item.spec.startsWith("/")) return [];
            const path = joinPath(dirOf(from), item.spec);
            return one(path && project.paths.has(path) ? path : null);
        }
        default:
            return [];
    }
}

/** How an import that isn't in the project is named, e.g. "react" or "from . import x". */
export function describeImport(item: RawImport) {
    if (item.names && /^\.+$/.test(item.spec))
        return `from ${item.spec} import ${item.names.join(", ")}`;
    return item.spec;
}
