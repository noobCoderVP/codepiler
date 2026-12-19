// codepiler: everything in codepiler/core, plus reading folders, zips and GitHub repos in Node.

import { statSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { RepoFile } from "@/types/repo";
import { version as packageVersion } from "../package.json";
import { CodepilerError } from "./errors";
import { checkOptions, FilterOptions, PileOptions, PileResult, Skipped } from "./options";
import { normalizePath, withoutRoot } from "./paths";
import { filterFiles } from "./filter";
import { runPipeline } from "./pipeline";
import { readFolder, ReadOptions } from "./read-disk";
import { readGitHubSource, readZipArchive } from "./read-sources";
import { ScopeEntry, scopeMatcher } from "./select";
import {
    buildScope,
    isGitHubSource,
    isZipPath,
    parsePathArg,
    PathArg,
    toRootRelative
} from "./sources";

export * from "./core";

export const version: string = packageVersion;

type Source =
    | { kind: "folder"; root: string; args: PathArg[] }
    | { kind: "zip" | "github"; location: string; args: PathArg[] };

type Read = { root: string; files: RepoFile[]; skipped: Skipped[]; warnings: string[] };

const isFile = (path: string) => statSync(path, { throwIfNoEntry: false })?.isFile() ?? false;

const kindOnDisk = (path: string) => {
    const info = statSync(path, { throwIfNoEntry: false });
    return info ? (info.isDirectory() ? "folder" : "file") : null;
};

/** Which source `options` name (a folder, a zip or a GitHub link), and the paths inside it. */
function detectSource(options: PileOptions): Source {
    const base = resolve(options.root ?? ".");
    const isArchive = (path: string, from: string) =>
        isGitHubSource(path) || (isZipPath(path) && isFile(resolve(from, path)));
    const kind = (path: string) => (isGitHubSource(path) ? "github" : "zip");

    const paths = options.paths ?? [];
    const rootIsArchive = options.root !== undefined && isArchive(options.root, process.cwd());
    const archives = paths.filter((path) => isArchive(path, base));
    // a folder root is only where the paths start; an archive root is a source of its own
    const sources = [...(rootIsArchive ? [options.root] : []), ...archives];
    if (sources.length > 1) {
        throw new CodepilerError(
            "MIXED_SOURCES",
            `Pile one source at a time: a folder, a zip file or a GitHub link, not ${sources.map((s) => `"${s}"`).join(" and ")}.`
        );
    }

    if (rootIsArchive) {
        const location = options.root!;
        return { kind: kind(location), location, args: paths.map(parsePathArg) };
    }
    if (archives.length === 1) {
        const [archive] = archives;
        const location = isGitHubSource(archive) ? archive : resolve(base, archive);
        return {
            kind: kind(archive),
            location,
            args: paths.filter((path) => path !== archive).map(parsePathArg)
        };
    }
    return {
        kind: "folder",
        root: base,
        args: paths.map((path) => {
            const arg = parsePathArg(path);
            return { ...arg, path: toRootRelative(base, arg.path) };
        })
    };
}

async function readSource(
    source: Source,
    options: PileOptions,
    scope: ScopeEntry[]
): Promise<Read> {
    if (source.kind === "folder") {
        // dependencies can be anywhere in the project, so then the whole of it is read
        const inScope = scopeMatcher(scope);
        const needsAll = scope.length === 0 || Boolean(options.deps || options.dependents);
        const root = basename(source.root) || "project";
        const wanted = needsAll ? undefined : (path: string) => inScope(withoutRoot(path, root));
        return { ...(await readFolder(source.root, options, wanted)), warnings: [] };
    }
    const read =
        source.kind === "zip"
            ? await readZipArchive(source.location, options)
            : await readGitHubSource(source.location, options);
    return { ...read, skipped: [] };
}

/** Whether `path` (without the root) is a file or folder among `files`, or neither. */
function kindAmong(files: RepoFile[], root: string) {
    const paths = new Set(files.map((file) => withoutRoot(file.path, root)));
    return (path: string) =>
        paths.has(path)
            ? "file"
            : [...paths].some((p) => p.startsWith(`${path}/`))
              ? "folder"
              : null;
}

/**
 * Reads a source and builds its prompt: a folder (`root`, default the current folder), a zip
 * file or a public GitHub link (as `root` or among `paths`). `paths` choose files, folders
 * and globs inside it; "src/a.ts:10-50" chooses lines.
 */
export async function pile(options: PileOptions = {}): Promise<PileResult> {
    checkOptions(options);
    const source = detectSource(options);

    // a folder's paths are looked up on disk, so they narrow what is read; an archive's are
    // looked up among its files, once they are read
    let found =
        source.kind === "folder"
            ? buildScope(source.args, (path) => kindOnDisk(join(source.root, path)))
            : null;
    const read = await readSource(source, options, found?.scope ?? []);
    if (source.kind !== "folder") {
        const args = source.args.map((arg) => ({ ...arg, path: normalizePath(arg.path) }));
        found = buildScope(args, kindAmong(read.files, read.root));
    }
    const { scope, ranges } = found!;
    checkOptions({ ranges });

    return runPipeline(
        read.files,
        read.root,
        { ...options, ranges: { ...ranges, ...options.ranges } },
        { skipped: read.skipped, scope, warnings: read.warnings }
    );
}

type ReadResult = { files: RepoFile[]; skipped: Skipped[] };

function withoutRoots(read: Read, keepRoot = false): ReadResult {
    const strip = (path: string) => (keepRoot ? path : withoutRoot(path, read.root));
    return {
        files: read.files.map((file) => ({ ...file, path: strip(file.path) })),
        skipped: read.skipped.map((entry) => ({ ...entry, path: strip(entry.path) }))
    };
}

/**
 * The text files of a folder that pass the filters, and those skipped with the reason. Paths
 * are relative to the folder, or start with its name with `rootName`. `paths` keeps only
 * those files, folders and globs.
 */
export async function readProject(
    root: string,
    options: ReadOptions & { paths?: string[]; rootName?: boolean } = {}
): Promise<ReadResult> {
    const read = await readFolder(root, options);
    if (options.paths) {
        const absolute = resolve(root);
        const { scope } = buildScope(
            options.paths.map((path) => ({ path: toRootRelative(absolute, path) })),
            (path) => kindOnDisk(join(absolute, path))
        );
        const inScope = scopeMatcher(scope);
        read.files = read.files.filter((file) => inScope(withoutRoot(file.path, read.root)));
    }
    return withoutRoots({ ...read, warnings: [] }, options.rootName);
}

/** A zip or GitHub read, through the same filters as a folder: they can only be stricter. */
function filtered(read: { root: string; files: RepoFile[] }, options: FilterOptions) {
    const { kept, skipped } = filterFiles(read.files, options);
    return withoutRoots({ root: read.root, files: kept, skipped, warnings: [] });
}

/** The text files in a zip, given as a path or as its bytes, with paths inside the zip. */
export async function readZip(
    source: string | Uint8Array,
    options: FilterOptions & Pick<ReadOptions, "signal" | "onProgress"> = {}
): Promise<ReadResult> {
    return filtered(await readZipArchive(source, options), options);
}

/** The text files of a public GitHub repo, or of one folder from a /tree/ link. */
export async function readGitHub(
    url: string,
    options: FilterOptions & Pick<ReadOptions, "signal" | "onProgress"> & { token?: string } = {}
): Promise<ReadResult> {
    return filtered(await readGitHubSource(url, options), options);
}
