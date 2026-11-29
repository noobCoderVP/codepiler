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
    "svg",
    "mp4",
    "mov",
    "avi",
    "mp3",
    "wav",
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
    "lockb"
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
    "credentials.json"
];
const SECRET_EXT = ["pem", "key", "p12", "pfx", "jks", "keystore"];
// .env.example and similar files list the variables without their values, so they are kept.
const ENV_TEMPLATE = /\.(example|sample|template|dist|defaults)$/;

export const MAX_FILE_SIZE = 200_000;

function isSecretFile(fileName: string, ext: string | undefined) {
    if (fileName === ".env") return true;
    if (fileName.startsWith(".env.")) return !ENV_TEMPLATE.test(fileName);
    return SECRET_FILE_NAMES.includes(fileName) || (!!ext && SECRET_EXT.includes(ext));
}

function isIgnoredDir(parts: string[], index: number) {
    const name = parts[index];
    return IGNORE_DIRS.includes(name) || (index === 1 && ROOT_ONLY_IGNORE_DIRS.includes(name));
}

/** `path` starts with the project's root folder, e.g. "repo/src/index.ts". */
export function shouldIncludeRepoPath(path: string, size: number) {
    const parts = path.toLowerCase().split("/");
    const fileName = parts.pop() || "";

    for (let index = 0; index < parts.length; index += 1) {
        if (isIgnoredDir(parts, index)) return false;
    }

    if (IGNORE_FILE_NAMES.includes(fileName)) return false;

    const ext = fileName.includes(".") ? fileName.split(".").pop() : undefined;

    if (ext && IGNORE_EXT.includes(ext)) return false;
    if (isSecretFile(fileName, ext)) return false;
    if (size > MAX_FILE_SIZE) return false;

    return true;
}

/** `path` is a folder path such as "repo/node_modules". */
export function isIgnoredDirPath(path: string) {
    const parts = path.toLowerCase().split("/");
    return isIgnoredDir(parts, parts.length - 1);
}

const BINARY_SNIFF_BYTES = 8000;

/** Decodes a file as UTF-8, or returns null when it looks binary (a NUL byte near the start). */
export function decodeText(bytes: Uint8Array): string | null {
    if (bytes.subarray(0, BINARY_SNIFF_BYTES).includes(0)) return null;
    return new TextDecoder().decode(bytes);
}

export type FileEntry = {
    file: File;
    path: string;
};

export function preFilterFiles(entries: Iterable<FileEntry>) {
    const filtered: FileEntry[] = [];

    for (const entry of entries) {
        if (shouldIncludeRepoPath(entry.path, entry.file.size)) filtered.push(entry);
    }

    return filtered;
}
