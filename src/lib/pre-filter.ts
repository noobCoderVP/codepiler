import { getExtension } from "./paths";

// Dependency and build folders, skipped wherever they appear.
const IGNORE_DIRS = [
    "node_modules",
    ".git",
    ".next",
    "dist",
    "build",
    "coverage",
    "vendor",
    ".turbo",
    ".cache",
    "__pycache__",
    ".pytest_cache",
    ".mypy_cache",
    ".ruff_cache",
    ".parcel-cache",
    ".svelte-kit",
    ".gradle",
    ".idea",
    ".vscode",
    ".svn",
    ".hg",
    ".venv",
    "venv",
    "target",
    "obj"
];

// Names that are also used for real source folders (Rust's src/bin, a scripts/bin), so they are
// skipped only directly under the project root, where they usually hold output or scratch files.
const ROOT_ONLY_IGNORE_DIRS = ["bin", "out", "tmp", "temp", "logs", "env"];

const IGNORE_EXT = [
    "png",
    "jpg",
    "jpeg",
    "gif",
    "webp",
    "bmp",
    "tif",
    "tiff",
    "avif",
    "heic",
    "svg",
    "mp4",
    "mov",
    "avi",
    "mkv",
    "webm",
    "mp3",
    "wav",
    "flac",
    "ogg",
    "zip",
    "tar",
    "gz",
    "rar",
    "7z",
    "pdf",
    "exe",
    "dll",
    "so",
    "dylib",
    "wasm",
    "pdb",
    "class",
    "pyc",
    "pyo",
    "whl",
    "jar",
    "war",
    "apk",
    "ttf",
    "otf",
    "woff",
    "woff2",
    "eot",
    "ico",
    "psd",
    "ai",
    "sketch",
    "db",
    "sqlite",
    "sqlite3",
    "lockb",
    // generated text: source maps and Jest snapshots
    "map",
    "snap"
];

const IGNORE_FILE_NAMES = [
    ".ds_store",
    "thumbs.db",
    "desktop.ini",
    "vite.svg",
    // lockfiles: large, generated, and rarely useful to an AI
    "package-lock.json",
    "npm-shrinkwrap.json",
    "yarn.lock",
    "pnpm-lock.yaml",
    "bun.lock",
    "cargo.lock",
    "poetry.lock",
    "pipfile.lock",
    "uv.lock",
    "composer.lock",
    "gemfile.lock",
    "go.sum",
    "flake.lock"
];

// Files that usually hold credentials, so they never end up in a prompt pasted into a chatbot.
const SECRET_FILE_NAMES = [
    "id_rsa",
    "id_dsa",
    "id_ecdsa",
    "id_ed25519",
    ".npmrc",
    ".pypirc",
    ".netrc",
    ".htpasswd",
    "credentials.json",
    "secrets.yml",
    "secrets.yaml"
];
const SECRET_EXT = ["pem", "key", "p12", "pfx", "jks", "keystore", "tfstate"];
// Google Cloud service account keys and Terraform state backups
const SECRET_NAME_PATTERNS = [/^service[-_]?account.*\.json$/, /\.tfstate\.backup$/];
// .env.example and similar files list the variables without their values, so they are kept.
const ENV_TEMPLATE = /\.(example|sample|template|dist|defaults)$/;

// Minified bundles are text, so the binary check doesn't catch them, but they are generated.
const MINIFIED = /\.min\.(js|mjs|cjs|css)$/;

export const MAX_FILE_SIZE = 200_000;

/** Whether a file usually holds credentials. Takes the names in lower case. */
export function isSecretFile(fileName: string, ext: string, parentDir: string | undefined) {
    if (fileName === ".env") return true;
    if (fileName.startsWith(".env.")) return !ENV_TEMPLATE.test(fileName);
    // the AWS CLI keeps access keys in .aws/credentials
    if (fileName === "credentials" && parentDir === ".aws") return true;
    return (
        SECRET_FILE_NAMES.includes(fileName) ||
        SECRET_EXT.includes(ext) ||
        SECRET_NAME_PATTERNS.some((pattern) => pattern.test(fileName))
    );
}

function isIgnoredDir(parts: string[], index: number) {
    const name = parts[index];
    return IGNORE_DIRS.includes(name) || (index === 1 && ROOT_ONLY_IGNORE_DIRS.includes(name));
}

/** `path` starts with the project's root folder, e.g. "repo/src/index.ts". */
export function shouldIncludeRepoPath(path: string, size: number) {
    const parts = path.toLowerCase().split("/");
    const fileName = parts.pop() || "";

    // from 1: the project's own folder is never ignored, so a project named "build" still opens
    for (let index = 1; index < parts.length; index += 1) {
        if (isIgnoredDir(parts, index)) return false;
    }

    if (isSkippedFileName(fileName, parts.at(-1))) return false;
    if (size > MAX_FILE_SIZE) return false;

    return true;
}

/**
 * The checks that need only a file's name and its folder's name: ignored names, minified
 * bundles, binary extensions and secret files. Lets folder walkers skip a file without
 * opening it.
 */
export function isSkippedFileName(fileName: string, parentDir: string | undefined) {
    const name = fileName.toLowerCase();
    if (IGNORE_FILE_NAMES.includes(name) || MINIFIED.test(name)) return true;

    const ext = getExtension(name);
    return IGNORE_EXT.includes(ext) || isSecretFile(name, ext, parentDir?.toLowerCase());
}

/** `path` is a folder path such as "repo/node_modules". */
export function isIgnoredDirPath(path: string) {
    const parts = path.toLowerCase().split("/");
    return isIgnoredDir(parts, parts.length - 1);
}

const BINARY_SNIFF_BYTES = 8000;

/** Decodes BOM-marked UTF-16 or ordinary UTF-8, returning null for binary content. */
export function decodeText(bytes: Uint8Array): string | null {
    const littleEndian = bytes[0] === 0xff && bytes[1] === 0xfe;
    const bigEndian = bytes[0] === 0xfe && bytes[1] === 0xff;
    if (littleEndian || bigEndian) {
        try {
            const decoder = new TextDecoder(littleEndian ? "utf-16le" : "utf-16be", {
                fatal: true
            });
            const text = decoder.decode(bytes);
            return text.includes("\0") ? null : text;
        } catch {
            return null;
        }
    }

    if (bytes.subarray(0, BINARY_SNIFF_BYTES).includes(0)) return null;
    return new TextDecoder().decode(bytes);
}

export type FileEntry = {
    file: File;
    path: string;
};

/**
 * Every path should start with the project's folder ("repo/src/a.ts"), as a picked or dropped
 * folder's paths do. Loose files, or several folders dropped together, are put under
 * `rootName`, so the project still has one name and the root-level rules still apply.
 */
export function withCommonRoot<T extends { path: string }>(items: T[], rootName: string): T[] {
    const first = items[0]?.path.split("/")[0];
    const shared = items.every(
        (item) => item.path.includes("/") && item.path.startsWith(`${first}/`)
    );
    return shared ? items : items.map((item) => ({ ...item, path: `${rootName}/${item.path}` }));
}

export function preFilterFiles(entries: Iterable<FileEntry>) {
    const filtered: FileEntry[] = [];

    for (const entry of entries) {
        if (shouldIncludeRepoPath(entry.path, entry.file.size)) filtered.push(entry);
    }

    return filtered;
}
