import { getExtension } from "@/lib/paths";

/** The languages whose imports are read. Each has its own scanner and resolution rules. */
export type DepLanguage =
    "js" | "css" | "html" | "python" | "go" | "rust" | "c" | "php" | "ruby" | "dart";

const BY_EXTENSION: Record<string, DepLanguage> = {
    js: "js",
    jsx: "js",
    mjs: "js",
    cjs: "js",
    ts: "js",
    tsx: "js",
    mts: "js",
    cts: "js",
    vue: "js",
    svelte: "js",
    astro: "js",
    css: "css",
    scss: "css",
    sass: "css",
    less: "css",
    html: "html",
    htm: "html",
    py: "python",
    pyi: "python",
    go: "go",
    rs: "rust",
    c: "c",
    h: "c",
    cc: "c",
    cpp: "c",
    cxx: "c",
    hpp: "c",
    hh: "c",
    hxx: "c",
    php: "php",
    rb: "ruby",
    dart: "dart"
};

/** Named in messages about which files can be read. */
export const SUPPORTED_LANGUAGES =
    "JavaScript, TypeScript, Vue, Svelte, CSS, HTML, Python, Go, Rust, C/C++, PHP, Ruby and Dart";

/** The language of a file whose imports can be read, or null. */
export function depLanguage(path: string): DepLanguage | null {
    return BY_EXTENSION[getExtension(path)] ?? null;
}

/** Files read to resolve imports: path aliases, Go module paths and package names. */
export function isDepConfig(path: string) {
    const name = path.slice(path.lastIndexOf("/") + 1);
    return /^[jt]sconfig(\..+)?\.json$/.test(name) || name === "package.json" || name === "go.mod";
}
