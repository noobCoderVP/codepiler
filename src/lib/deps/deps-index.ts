import { depLanguage, isDepConfig } from "./languages";
import { buildProject, Project } from "./project";
import { describeImport, resolveImport } from "./resolve";
import { RawImport, scanImports } from "./scan";

/**
 * A read file's imports: the project files they lead to and, by how they are written, those
 * outside the project (packages, the standard library, files that weren't imported). `error`
 * when its imports couldn't be read.
 */
export type FileDeps = { imports: string[]; outside: string[] } | { error: string };

export type DepsResult = {
    /** Every file whose language is read, by path. */
    deps: Record<string, FileDeps>;
    /** Config files that couldn't be read, so what they set isn't followed. */
    configErrors: string[];
};

export type DepsFile = { path: string; content: string };

export const READ_ERROR = "Couldn't read the imports in this file.";

function resolveFile(project: Project, path: string, found: RawImport[]): FileDeps {
    const imports = new Set<string>();
    const outside = new Set<string>();
    for (const item of found) {
        try {
            const targets = resolveImport(project, path, item);
            if (targets.length === 0) outside.add(describeImport(item));
            for (const target of targets) if (target !== path) imports.add(target);
        } catch {
            outside.add(describeImport(item));
        }
    }
    return { imports: [...imports], outside: [...outside] };
}

/**
 * The project's imports, kept up to date file by file. An edited file is scanned and matched
 * to files again on its own; a file added, removed or renamed, or a changed config, can change
 * where any import leads, so then every file is matched again (without scanning it again).
 */
export function createDepsIndex() {
    const scanned = new Map<string, RawImport[] | { error: string }>();
    const configs = new Map<string, string>();
    const resolved = new Map<string, FileDeps>();
    let paths: string[] = [];
    let project: Project | null = null;

    const resolveAllAgain = () => {
        project = null;
        resolved.clear();
    };

    function update(file: DepsFile) {
        if (isDepConfig(file.path)) {
            configs.set(file.path, file.content);
            resolveAllAgain();
        }
        if (!depLanguage(file.path)) return;
        resolved.delete(file.path);
        try {
            scanned.set(file.path, scanImports(file.path, file.content));
        } catch {
            scanned.set(file.path, { error: READ_ERROR });
        }
    }

    function setPaths(next: string[]) {
        paths = next;
        const current = new Set(next);
        for (const path of [...scanned.keys()]) if (!current.has(path)) scanned.delete(path);
        for (const path of [...configs.keys()]) if (!current.has(path)) configs.delete(path);
        resolveAllAgain();
    }

    return {
        /** Replaces everything: `files` are those to read, `allPaths` every file of the project. */
        setFiles(files: DepsFile[], allPaths: string[]) {
            scanned.clear();
            configs.clear();
            files.forEach(update);
            setPaths(allPaths);
        },

        /** Rescans changed files and, when files were added, removed or renamed, takes the new list. */
        update(files: DepsFile[], allPaths: string[] | null) {
            files.forEach(update);
            if (allPaths) setPaths(allPaths);
        },

        result(): DepsResult {
            project ??= buildProject(paths, configs);
            const deps: Record<string, FileDeps> = {};
            for (const [path, found] of scanned) {
                let entry = resolved.get(path);
                if (!entry) {
                    entry = Array.isArray(found) ? resolveFile(project, path, found) : found;
                    resolved.set(path, entry);
                }
                deps[path] = entry;
            }
            return { deps, configErrors: project.configErrors };
        }
    };
}

type DepsIndex = ReturnType<typeof createDepsIndex>;

/** What the page sends: a new project, or the files that changed since the last message. */
export type DepsRequest =
    | { type: "files"; version: number; files: DepsFile[]; paths: string[] }
    | { type: "update"; version: number; files: DepsFile[]; paths: string[] | null };

export type DepsAnswer =
    | { type: "result"; version: number; result: DepsResult }
    /** The new entries of edited files only. */
    | { type: "patch"; version: number; changed: Record<string, FileDeps> }
    | { type: "error"; version: number; error: string };

/**
 * Applies `message` to `index` and makes its answer. A new project, or a change to its list
 * of files or to a config, gets the whole result; an edit only the edited files' entries, so
 * typing doesn't copy the whole result back to the page each time.
 */
export function answer(index: DepsIndex, message: DepsRequest): DepsAnswer {
    try {
        if (message.type === "files") index.setFiles(message.files, message.paths);
        else index.update(message.files, message.paths);
        const result = index.result();
        const whole =
            message.type === "files" ||
            message.paths !== null ||
            message.files.some((f) => isDepConfig(f.path));
        if (whole) return { type: "result", version: message.version, result };

        const changed: Record<string, FileDeps> = {};
        for (const { path } of message.files) {
            if (result.deps[path]) changed[path] = result.deps[path];
        }
        return { type: "patch", version: message.version, changed };
    } catch (error) {
        return { type: "error", version: message.version, error: String(error) };
    }
}
