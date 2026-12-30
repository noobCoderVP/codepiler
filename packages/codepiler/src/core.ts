// codepiler/core: builds prompts from files already in memory. Runs anywhere JavaScript does
// (Node, browsers, edge functions, Deno, Bun), so nothing here may touch the file system.

import { findDependencies as findDependenciesInProject } from "@/lib/deps/find-deps";
import { buildDocument as buildDocumentFromFiles } from "@/lib/viewer-formatters";
import { checkOptions, Format, LineRange, PileFilesOptions, PileResult } from "./options";
import { withoutRoot, withRoot } from "./paths";
import { runPipeline } from "./pipeline";

/** A file to pile: its path in the project ("src/a.ts") and its text. */
export type SourceFile = { path: string; content: string };

// in-memory files have no folder name, so the pipeline gives them this one
const ROOT = "project";

/**
 * Builds the prompt from files already in memory: the same filters, selection and formats as
 * pile(), and the same prompt as the app. `.gitignore` files among `files` are followed.
 */
export function pileFiles(files: SourceFile[], options: PileFilesOptions = {}): PileResult {
    checkOptions(options);
    return runPipeline(
        files.map((file) => ({
            path: withRoot(file.path, ROOT),
            content: file.content,
            size: file.content.length
        })),
        ROOT,
        options
    );
}

/** The files' code in `format`, with a tree first if given, and the line where each starts. */
export function buildDocument(
    format: Format,
    files: SourceFile[],
    options: { tree?: string; ranges?: Record<string, LineRange> } = {}
) {
    return buildDocumentFromFiles(
        format,
        files.map((file) => ({ ...file, size: file.content.length })),
        options
    );
}

/**
 * The files `start` imports (or that import it, with "importedBy"), up to `depth` steps away,
 * nearest first. JS/TS (with tsconfig aliases), CSS, HTML, Python, Go, Rust, C/C++, PHP, Ruby, Dart.
 */
export function findDependencies(
    files: SourceFile[],
    start: string[],
    options: { depth: number; direction: "imports" | "importedBy" }
): string[] {
    return findDependenciesInProject(
        files.map((file) => ({ path: withRoot(file.path, ROOT), content: file.content })),
        start.map((path) => withRoot(path, ROOT)),
        options
    ).map((path) => withoutRoot(path, ROOT));
}

export { countText as countTokens } from "@/lib/count-text";
export { findSecrets } from "@/lib/detect-secrets";
export { findModels as findModel, MODEL_PRESETS, type ModelPreset } from "@/lib/models";
export { assemblePrompt, buildProjectTree, FORMAT_EXTENSIONS } from "@/lib/viewer-formatters";
export { CodepilerError, type CodepilerErrorCode } from "./errors";
export type {
    BuildOptions,
    FilterOptions,
    Format,
    GrepOptions,
    LineRange,
    PiledFile,
    PileFilesOptions,
    PileOptions,
    PileResult,
    SelectOptions,
    SkipReason,
    Skipped
} from "./options";
export { getPreset, SYSTEM_PRESETS, TASK_PRESETS, type Preset, type PresetKind } from "./presets";
