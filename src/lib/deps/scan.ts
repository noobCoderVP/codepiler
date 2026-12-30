import { DepLanguage, depLanguage } from "./languages";

/**
 * One import as written in a file, before it is matched to a file of the project.
 * `kind` is "mod" for Rust's `mod x;` and "system" for C's `#include <x>`; `names` are what a
 * Python `from x import a, b` takes, which may themselves be modules.
 */
export type RawImport = { spec: string; kind?: "mod" | "system"; names?: string[] };

type CommentStyle = {
    /** Markers that start a comment running to the end of the line. */
    line: string[];
    block?: [open: string, close: string];
    /** Characters that open a string; strings are kept, since imports are written in them. */
    quotes: string;
    /** Python's """docstrings""", blanked like comments. */
    tripleQuotes?: boolean;
    /** CSS url() may contain // without starting a comment. */
    urls?: boolean;
};

const C_STYLE: CommentStyle = { line: ["//"], block: ["/*", "*/"], quotes: "\"'" };
const JS_STYLE: CommentStyle = { ...C_STYLE, quotes: "\"'`" };
const GO_STYLE = JS_STYLE;
// a quote in Rust is usually a lifetime ('a), not a string
const RUST_STYLE: CommentStyle = { ...C_STYLE, quotes: '"' };
const PYTHON_STYLE: CommentStyle = { line: ["#"], quotes: "\"'", tripleQuotes: true };
const RUBY_STYLE: CommentStyle = { line: ["#"], quotes: "\"'" };
const DART_STYLE: CommentStyle = { ...C_STYLE, tripleQuotes: true };
const PHP_STYLE: CommentStyle = { line: ["//", "#"], block: ["/*", "*/"], quotes: "\"'" };
const CSS_STYLE: CommentStyle = { line: ["//"], block: ["/*", "*/"], quotes: "\"'", urls: true };
const HTML_STYLE: CommentStyle = { line: [], block: ["<!--", "-->"], quotes: "" };
export const JSON_STYLE = C_STYLE;

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

/**
 * One pattern matching, at each point, whichever comes first of a string or a comment, so a
 * comment marker inside a string isn't taken for a comment. A string ends at its closing
 * quote or, except a ` one, at the end of the line.
 */
function tokenPattern(style: CommentStyle) {
    const parts: string[] = [];
    if (style.urls)
        parts.push(String.raw`[uU][rR][lL]\(\s*(?:"[^"\n]*"|'[^'\n]*'|[^\s()"']+)\s*\)`);
    if (style.tripleQuotes) parts.push(`"""[\\s\\S]*?(?:"""|$)`, `'''[\\s\\S]*?(?:'''|$)`);
    for (const quote of style.quotes) {
        const q = escape(quote);
        parts.push(
            quote === "`"
                ? `${q}(?:[^${q}\\\\]|\\\\[\\s\\S])*${q}?`
                : `${q}(?:[^${q}\\\\\\n]|\\\\[\\s\\S])*${q}?`
        );
    }
    for (const marker of style.line) parts.push(`${escape(marker)}[^\\n]*`);
    if (style.block) {
        parts.push(`${escape(style.block[0])}[\\s\\S]*?(?:${escape(style.block[1])}|$)`);
    }
    return new RegExp(parts.join("|"), "g");
}

const patterns = new Map<CommentStyle, RegExp>();

/**
 * The code with every comment replaced by spaces (line breaks kept), so an import that is
 * commented out isn't found. Strings are left alone, so `"// not a comment"` stays.
 */
export function blankComments(code: string, style: CommentStyle): string {
    let pattern = patterns.get(style);
    if (!pattern) {
        pattern = tokenPattern(style);
        patterns.set(style, pattern);
    }
    return code.replace(pattern, (token) => {
        const isString =
            style.quotes.includes(token[0]) && !(style.tripleQuotes && /^("""|''')/.test(token));
        const isUrl = style.urls && /^[uU][rR][lL]\(/.test(token);
        return isString || isUrl ? token : token.replace(/[^\n]/g, " ");
    });
}

const each = (code: string, pattern: RegExp) => Array.from(code.matchAll(pattern));

// `import x from "y"`, `import "y"`, `export { a } from "y"`, `import type { T } from "y"`
const JS_STATIC =
    /(?<![\w$.])(?:import|export)\s+(?:type\s+)?(?:[\w$*{}\s,]+?\s+from\s*)?["']([^"'\n]+)["']/g;
// `import("y")`, `require("y")`
const JS_CALL = /(?<![\w$.])(?:import|require)\s*\(\s*["'`]([^"'`\n]+)["'`]\s*[,)]/g;

function scanJs(code: string, path: string): RawImport[] {
    if (/\.(vue|svelte|astro)$/i.test(path)) {
        // only the scripts import; an Astro component's script is its --- frontmatter ---
        const scripts = each(code, /<script\b[^>]*>([\s\S]*?)<\/script>/gi).map((m) => m[1]);
        const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(code);
        code = [frontmatter?.[1] ?? "", ...scripts].join("\n");
    }
    const clean = blankComments(code, JS_STYLE);
    return [...each(clean, JS_STATIC), ...each(clean, JS_CALL)]
        .map((m) => m[1])
        .filter((spec) => !spec.includes("${"))
        .map((spec) => ({ spec }));
}

function quoteSassImports(line: string) {
    // The sticky flag stops at a media query, so "screen, print" can't add a file called print.
    return line.replace(
        /(\s*(?:@import|,)\s*)(?:"[^"]*"|'[^']*'|([\w./-]+))(?=\s*(?:,|$))/gy,
        (token, prefix, spec) => (spec ? `${prefix}"${spec}"` : token)
    );
}

function scanCss(code: string, path: string): RawImport[] {
    let clean = blankComments(code, CSS_STYLE);
    if (/\.sass$/i.test(path)) {
        clean = clean.replace(/^[ \t]*@import[ \t]+[^;\n]+/gm, quoteSassImports);
    }
    return each(clean, /@(?:import|use|forward)\s+([^;\n]+)/g).flatMap((m) =>
        each(m[1], /url\(\s*(?:"([^"]+)"|'([^']+)'|([^\s()"']+))\s*\)|["']([^"']+)["']/gi).map(
            (s) => ({ spec: s[1] ?? s[2] ?? s[3] ?? s[4] })
        )
    );
}

function scanHtml(code: string): RawImport[] {
    const clean = blankComments(code, HTML_STYLE);
    const scripts = each(clean, /<script\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/gi).map((m) => m[1]);
    const styles = each(clean, /<link\b[^>]*>/gi)
        .map((m) => m[0])
        .filter((tag) => /\brel\s*=\s*["']?(?:stylesheet|modulepreload)\b/i.test(tag))
        .map((tag) => /\bhref\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1])
        .filter((href): href is string => !!href);
    return [...scripts, ...styles].map((spec) => ({ spec }));
}

/** `a as b, c` → ["a", "c"]: the names an import list takes. */
function importedNames(list: string) {
    return list
        .replace(/[()\\]/g, " ")
        .split(",")
        .map((name) =>
            name
                .trim()
                .split(/\s+as\s+/)[0]
                .trim()
        )
        .filter((name) => name && name !== "*");
}

function scanPython(code: string): RawImport[] {
    const clean = blankComments(code, PYTHON_STYLE);
    const plain = each(clean, /^[ \t]*import[ \t]+([^\n;]+)/gm).flatMap((m) =>
        importedNames(m[1]).map((spec) => ({ spec }))
    );
    const from = each(
        clean,
        /^[ \t]*from[ \t]+(\.*[\w.]*)[ \t]+import[ \t]+(\([^)]*\)|[^\n;]+)/gm
    ).map((m) => ({ spec: m[1], names: importedNames(m[2]) }));
    return [...plain, ...from];
}

function scanGo(code: string): RawImport[] {
    const clean = blankComments(code, GO_STYLE);
    const blocks = each(clean, /^\s*import\s*\(([^)]*)\)/gm).flatMap((m) =>
        each(m[1], /"([^"]+)"/g).map((s) => s[1])
    );
    const single = each(clean, /^\s*import\s+(?:[\w.]+\s+)?"([^"]+)"/gm).map((m) => m[1]);
    return [...blocks, ...single].map((spec) => ({ spec }));
}

/** `crate::a::{b, c::{d, e}}` → crate::a::b, crate::a::c::d, crate::a::c::e. */
export function expandUse(tree: string): string[] {
    const text = tree.replace(/\s+/g, " ").trim();
    const open = text.indexOf("{");
    if (open === -1) {
        const path = text.split(" as ")[0].trim().replace(/::\*$/, "");
        return path ? [path] : [];
    }
    const head = text.slice(0, open).trim();
    let depth = 0;
    let close = text.length;
    const items: string[] = [];
    let start = open + 1;
    for (let i = open; i < text.length; i++) {
        if (text[i] === "{") depth++;
        else if (text[i] === "}" && --depth === 0) {
            close = i;
            break;
        } else if (text[i] === "," && depth === 1) {
            items.push(text.slice(start, i));
            start = i + 1;
        }
    }
    items.push(text.slice(start, close));
    return items
        .map((item) => item.trim())
        .filter(Boolean)
        .flatMap((item) => (item === "self" ? [head.replace(/::$/, "")] : expandUse(head + item)));
}

function scanRust(code: string): RawImport[] {
    const clean = blankComments(code, RUST_STYLE);
    const visibility = String.raw`(?:pub(?:\s*\([^)]*\))?\s+)?`;
    const mods = each(
        clean,
        new RegExp(String.raw`^\s*${visibility}mod\s+([A-Za-z_]\w*)\s*;`, "gm")
    ).map((m) => ({ spec: m[1], kind: "mod" as const }));
    // only paths into this crate lead to its files; other crates are dependencies
    const uses = each(clean, new RegExp(String.raw`^\s*${visibility}use\s+([^;]+);`, "gm"))
        .flatMap((m) => expandUse(m[1]))
        .filter((path) => /^(crate|self|super)::/.test(path))
        .map((spec) => ({ spec }));
    return [...mods, ...uses];
}

function scanC(code: string): RawImport[] {
    const clean = blankComments(code, C_STYLE);
    return each(clean, /^[ \t]*#[ \t]*include[ \t]*([<"])([^>"\n]+)[>"]/gm).map((m) =>
        m[1] === "<" ? { spec: m[2], kind: "system" as const } : { spec: m[2] }
    );
}

function scanPhp(code: string): RawImport[] {
    const clean = blankComments(code, PHP_STYLE);
    return each(
        clean,
        /(?<![\w$])(?:require|include)(?:_once)?\s*\(?\s*((?:__DIR__|dirname\s*\(\s*__FILE__\s*\))\s*\.\s*)?["']([^"'\n]+)["']/gi
    ).map((m) => ({ spec: m[1] ? `./${m[2].replace(/^\/+/, "")}` : m[2] }));
}

function scanRuby(code: string): RawImport[] {
    const clean = blankComments(code, RUBY_STYLE);
    const relative = each(clean, /(?<![\w.])require_relative\s*\(?\s*["']([^"'\n]+)["']/g).map(
        (m) => ({ spec: m[1].startsWith(".") ? m[1] : `./${m[1]}` })
    );
    const plain = each(clean, /(?<![\w.])require\s*\(?\s*["']([^"'\n]+)["']/g).map((m) => ({
        spec: m[1]
    }));
    return [...relative, ...plain];
}

function scanDart(code: string): RawImport[] {
    const clean = blankComments(code, DART_STYLE);
    return each(clean, /(?:^|;)\s*(?:import|export|part(?!\s+of\b))\s+([^;]+)(?=;)/gm)
        .flatMap((m) => each(m[1], /(?:^|\))\s*r?["']([^"'\n]+)["']/g))
        .map((m) => ({ spec: m[1] }));
}

const SCANNERS: Record<DepLanguage, (code: string, path: string) => RawImport[]> = {
    js: scanJs,
    css: scanCss,
    html: scanHtml,
    python: scanPython,
    go: scanGo,
    rust: scanRust,
    c: scanC,
    php: scanPhp,
    ruby: scanRuby,
    dart: scanDart
};

/**
 * The imports written in a file, each once, in the order found. Empty for a file whose
 * language isn't read: check depLanguage() to tell that apart from a file without imports.
 */
export function scanImports(path: string, content: string): RawImport[] {
    const language = depLanguage(path);
    const found = language ? SCANNERS[language](content, path) : [];

    const seen = new Set<string>();
    return found.filter((item) => {
        const key = `${item.kind ?? ""}:${item.spec}:${item.names?.join(",") ?? ""}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}
