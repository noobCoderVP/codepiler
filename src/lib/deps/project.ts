import { blankComments, JSON_STYLE } from "./scan";

/** One `compilerOptions.paths` entry, with its targets made project paths. */
type PathAlias = { prefix: string; suffix: string; wildcard: boolean; targets: string[] };
export type TsOptions = { baseUrl: string | null; aliases: PathAlias[] };

/**
 * What resolving imports needs to know about the project: which files exist, and what its
 * config files say (tsconfig path aliases, package names, Go module paths, Rust crates).
 */
export type Project = {
    paths: Set<string>;
    filesInDir: Map<string, string[]>;
    /** Folders holding a tsconfig/jsconfig, with all of their options merged. */
    tsOptions: Map<string, TsOptions>;
    /** Each folder's nearest options, filled in as imports are resolved. */
    nearestTsOptions: Map<string, TsOptions | null>;
    /** Packages of a monorepo by name: their folder and entry files. */
    packages: Map<string, { dir: string; entries: string[] }>;
    goModules: { dir: string; module: string }[];
    crates: Set<string>;
    /** Config files that couldn't be read, e.g. a tsconfig.json with a syntax error. */
    configErrors: string[];
};

export const dirOf = (path: string) => path.slice(0, Math.max(0, path.lastIndexOf("/")));
export const baseName = (path: string) => path.slice(path.lastIndexOf("/") + 1);

/** `base` and `relative` joined, with . and .. applied; null if it climbs above the top. */
export function joinPath(base: string, relative: string): string | null {
    const parts: string[] = [];
    for (const part of `${base}/${relative}`.split("/")) {
        if (part === "" || part === ".") continue;
        if (part === "..") {
            if (parts.length === 0) return null;
            parts.pop();
        } else parts.push(part);
    }
    return parts.join("/");
}

/** JSON as written in tsconfig.json: comments and trailing commas allowed. */
export function parseJsonc(text: string): unknown {
    return JSON.parse(blankComments(text, JSON_STYLE).replace(/,(\s*[}\]])/g, "$1"));
}

const isObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);

function readTsOptions(
    path: string,
    configs: Map<string, string>,
    errors: string[],
    depth = 0
): { baseUrl?: string; aliases?: PathAlias[] } {
    const text = configs.get(path);
    if (text === undefined || depth > 5) return {};
    let json: unknown;
    try {
        json = parseJsonc(text);
    } catch {
        errors.push(path);
        return {};
    }
    if (!isObject(json)) return {};

    // a config extending another in the project inherits what it doesn't set itself
    let inherited: { baseUrl?: string; aliases?: PathAlias[] } = {};
    const parents = Array.isArray(json.extends) ? json.extends : [json.extends];
    for (const parent of parents) {
        if (typeof parent !== "string" || !parent.startsWith(".")) continue;
        const parentPath = joinPath(
            dirOf(path),
            parent.endsWith(".json") ? parent : `${parent}.json`
        );
        if (parentPath)
            inherited = { ...inherited, ...readTsOptions(parentPath, configs, errors, depth + 1) };
    }

    const options = isObject(json.compilerOptions) ? json.compilerOptions : {};
    const own: { baseUrl?: string; aliases?: PathAlias[] } = {};
    if (typeof options.baseUrl === "string") {
        own.baseUrl = joinPath(dirOf(path), options.baseUrl) ?? undefined;
    }
    if (isObject(options.paths)) {
        // targets are relative to baseUrl, or without one to the config that lists them
        const from = own.baseUrl ?? inherited.baseUrl ?? dirOf(path);
        own.aliases = Object.entries(options.paths).map(([pattern, targets]) => {
            const star = pattern.indexOf("*");
            return {
                prefix: star === -1 ? pattern : pattern.slice(0, star),
                suffix: star === -1 ? "" : pattern.slice(star + 1),
                wildcard: star !== -1,
                targets: (Array.isArray(targets) ? targets : [])
                    .filter((t): t is string => typeof t === "string")
                    .map((t) => joinPath(from, t))
                    .filter((t): t is string => t !== null)
            };
        });
    }
    return { ...inherited, ...own };
}

/** Entry files a package.json names: `source`, `module`, `main`, `exports["."]`… */
function packageEntries(json: Record<string, unknown>): string[] {
    const entries: string[] = [];
    const add = (value: unknown) => {
        if (typeof value === "string") entries.push(value);
        else if (isObject(value)) Object.values(value).forEach(add);
    };
    for (const key of ["source", "module", "main", "types"]) add(json[key]);
    const exports = json.exports;
    add(isObject(exports) && "." in exports ? exports["."] : exports);
    return entries;
}

/** Reads the configs among `configs` (path → text) for a project made of `paths`. */
export function buildProject(paths: string[], configs: Map<string, string>): Project {
    const filesInDir = new Map<string, string[]>();
    for (const path of paths) {
        const dir = dirOf(path);
        const list = filesInDir.get(dir);
        if (list) list.push(path);
        else filesInDir.set(dir, [path]);
    }

    const project: Project = {
        paths: new Set(paths),
        filesInDir,
        tsOptions: new Map(),
        nearestTsOptions: new Map(),
        packages: new Map(),
        goModules: [],
        crates: new Set(paths.filter((p) => baseName(p) === "Cargo.toml").map(dirOf)),
        configErrors: []
    };

    // tsconfig.json first, so its options win over tsconfig.app.json and the like
    const tsConfigs = [...configs.keys()]
        .filter((path) => /^[jt]sconfig(\..+)?\.json$/.test(baseName(path)))
        .sort((a, b) => baseName(a).length - baseName(b).length);
    for (const path of tsConfigs) {
        const options = readTsOptions(path, configs, project.configErrors);
        const dir = dirOf(path);
        const merged = project.tsOptions.get(dir) ?? { baseUrl: null, aliases: [] };
        merged.baseUrl ??= options.baseUrl ?? null;
        merged.aliases.push(...(options.aliases ?? []));
        project.tsOptions.set(dir, merged);
    }
    for (const options of project.tsOptions.values()) {
        // like TypeScript, the alias with the longest prefix wins
        options.aliases.sort((a, b) => b.prefix.length - a.prefix.length);
    }

    for (const [path, text] of configs) {
        const name = baseName(path);
        if (name === "package.json") {
            try {
                const json = JSON.parse(text);
                if (isObject(json) && typeof json.name === "string") {
                    project.packages.set(json.name, {
                        dir: dirOf(path),
                        entries: packageEntries(json)
                    });
                }
            } catch {
                project.configErrors.push(path);
            }
        } else if (name === "go.mod") {
            const modulePath = /^\s*module\s+(\S+)/m.exec(text)?.[1];
            if (modulePath) project.goModules.push({ dir: dirOf(path), module: modulePath });
        }
    }
    project.goModules.sort((a, b) => b.module.length - a.module.length);

    return project;
}
