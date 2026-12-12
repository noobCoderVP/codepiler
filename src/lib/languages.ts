/** The parts of a Monaco language registration used to recognise its files. */
export type LanguageInfo = {
    id: string;
    extensions?: string[];
    filenames?: string[];
    firstLine?: string;
};

/** A regular expression source matching a whole file path, and the language of such files. */
export type PathMatcher = { id: string; pattern: string };

/** Extensions Monaco has no language for, shown with the closest one it has. */
const FALLBACK_EXTENSIONS: Record<string, string> = {
    vue: "html",
    svelte: "html",
    astro: "html",
    ejs: "html",
    erb: "html",
    mdx: "markdown",
    jsonc: "json",
    json5: "json",
    toml: "ini",
    conf: "ini",
    cfg: "ini",
    env: "ini",
    gradle: "java",
    kts: "kotlin"
};

/** File names (as regular expression sources, matched whole and ignoring case) Monaco doesn't know. */
const FALLBACK_NAMES: [string, string][] = [
    ["\\.env(?:\\..+)?", "ini"],
    ["\\.[\\w-]*ignore", "shell"],
    ["dockerfile(?:\\..+)?", "dockerfile"],
    ["(?:.+\\.)?containerfile", "dockerfile"]
];

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

function baseName(path: string) {
    return path.slice(path.lastIndexOf("/") + 1);
}

/**
 * Builds a function giving the Monaco language of a file from its name, then its extension,
 * then its first line (for scripts such as `#!/usr/bin/env python`). Unknown files are plain text.
 */
export function createLanguageDetector(languages: LanguageInfo[]) {
    const byName = new Map<string, string>();
    const byExtension = new Map<string, string>();
    const byFirstLine: [RegExp, string][] = [];

    // the first registration of a name or extension wins, as in Monaco
    for (const language of languages) {
        for (const name of language.filenames ?? []) {
            if (!byName.has(name.toLowerCase())) byName.set(name.toLowerCase(), language.id);
        }
        for (const extension of language.extensions ?? []) {
            const key = extension.toLowerCase();
            if (!byExtension.has(key)) byExtension.set(key, language.id);
        }
        if (language.firstLine) {
            try {
                byFirstLine.push([new RegExp(language.firstLine), language.id]);
            } catch {
                // a pattern this browser can't compile just isn't used
            }
        }
    }

    const known = new Set(languages.map((language) => language.id));
    const fallbackNames = FALLBACK_NAMES.filter(([, id]) => known.has(id)).map(
        ([pattern, id]) => [new RegExp(`^${pattern}$`, "i"), id] as const
    );

    return function detect(path: string, firstLine = ""): string {
        const name = baseName(path).toLowerCase();

        const named = byName.get(name);
        if (named) return named;

        // longest extension first, so "x.d.ts" would prefer ".d.ts" over ".ts"
        for (let dot = name.indexOf("."); dot !== -1; dot = name.indexOf(".", dot + 1)) {
            const id = byExtension.get(name.slice(dot));
            if (id) return id;
        }

        for (const [pattern, id] of fallbackNames) {
            if (pattern.test(name)) return id;
        }

        const extension = name.includes(".") ? name.slice(name.lastIndexOf(".") + 1) : "";
        const fallback = FALLBACK_EXTENSIONS[extension];
        if (fallback && known.has(fallback)) return fallback;

        for (const [pattern, id] of byFirstLine) {
            if (pattern.test(firstLine)) return id;
        }

        return "plaintext";
    };
}

/**
 * One matcher per language, matching whole paths the way createLanguageDetector would (except
 * by first line), for tokenizers that pick a language from a file path written in the text.
 * Name matchers come first, as names are checked before extensions.
 */
export function createPathMatchers(languages: LanguageInfo[]): PathMatcher[] {
    const names = new Map<string, string[]>();
    const extensions = new Map<string, string[]>();
    const seenNames = new Set<string>();
    const seenExtensions = new Set<string>();
    const add = (map: Map<string, string[]>, id: string, pattern: string) =>
        map.set(id, [...(map.get(id) ?? []), pattern]);

    for (const language of languages) {
        for (const name of language.filenames ?? []) {
            const key = name.toLowerCase();
            if (seenNames.has(key)) continue;
            seenNames.add(key);
            add(names, language.id, escapeRegExp(name));
        }
        for (const extension of language.extensions ?? []) {
            const key = extension.toLowerCase();
            if (seenExtensions.has(key)) continue;
            seenExtensions.add(key);
            add(extensions, language.id, escapeRegExp(extension));
        }
    }

    const known = new Set(languages.map((language) => language.id));
    for (const [pattern, id] of FALLBACK_NAMES) if (known.has(id)) add(names, id, pattern);
    for (const [extension, id] of Object.entries(FALLBACK_EXTENSIONS)) {
        if (known.has(id) && !seenExtensions.has(`.${extension}`)) {
            add(extensions, id, escapeRegExp(`.${extension}`));
        }
    }

    return [
        ...[...names].map(([id, list]) => ({ id, pattern: `(?:.*/)?(?:${list.join("|")})` })),
        ...[...extensions].map(([id, list]) => ({ id, pattern: `.*(?:${list.join("|")})` }))
    ];
}
