import { countText } from "@/lib/count-text";
import { findSecrets } from "@/lib/detect-secrets";
import { getExtension } from "@/lib/paths";
import { isSecretFile } from "@/lib/pre-filter";
import { promptCount } from "@/lib/prompt-tokens";
import {
    assemblePrompt,
    buildDocument,
    buildProjectTree,
    sliceLines
} from "@/lib/viewer-formatters";
import { RepoFile } from "@/types/repo";
import { CodepilerError } from "./errors";
import { filterFiles } from "./filter";
import {
    BuildOptions,
    FilterOptions,
    LineRange,
    PiledFile,
    PileResult,
    resolveModel,
    SelectOptions,
    Skipped
} from "./options";
import { withoutRoot, withRoot } from "./paths";
import { ScopeEntry, selectFiles } from "./select";

export type PipelineOptions = SelectOptions & BuildOptions & FilterOptions & { rootName?: boolean };

/** What a reader found on the way, for the result. */
export type PipelineExtra = { skipped?: Skipped[]; scope?: ScopeEntry[]; warnings?: string[] };

function noFilesMessage(skipped: number) {
    if (skipped === 0) return "No files matched.";
    return `No files matched. ${skipped} were skipped (run "codepiler ls --skipped" to see which and why).`;
}

function budgetFor(options: BuildOptions, tokens: number): PileResult["budget"] {
    if (options.budget !== undefined) {
        return { name: "custom", limit: options.budget, over: tokens > options.budget };
    }
    if (options.model === undefined) return null;
    const { name, limit } = resolveModel(options.model);
    return { name, limit, over: tokens > limit };
}

const isSecretPath = (path: string) => {
    const parts = path.toLowerCase().split("/");
    const name = parts.at(-1) ?? "";
    return isSecretFile(name, getExtension(name), parts.at(-2));
};

/**
 * Filters, selects and builds: `files` (paths starting with `root`) to the prompt and what's
 * known about it. Every path in the result is without the root unless `rootName` is set.
 */
export function runPipeline(
    files: RepoFile[],
    root: string,
    options: PipelineOptions,
    extra: PipelineExtra = {}
): PileResult {
    const out = (path: string) => (options.rootName ? path : withoutRoot(path, root));

    const { kept, skipped: filterSkipped } = filterFiles(files, options);
    const { selected, filtered } = selectFiles(kept, root, options, extra.scope);
    const skipped = [
        ...(extra.skipped ?? []),
        ...filterSkipped,
        ...filtered.map((path): Skipped => ({ path, reason: "filtered" }))
    ].map(({ path, reason }) => ({ path: out(path), reason }));

    if (selected.length === 0) {
        throw new CodepilerError("NO_FILES", noFilesMessage(skipped.length), { skipped });
    }

    const format = options.format ?? "text";
    const system = options.system ?? "";
    const task = options.task ?? "";
    const chosen = selected.map(({ file }) => ({ ...file, path: out(file.path) }));
    const ranges: Record<string, LineRange> = {};
    for (const [path, range] of Object.entries(options.ranges ?? {})) {
        ranges[out(withRoot(path, root))] = range;
    }
    const tree = options.tree ? buildProjectTree(chosen.map((f) => f.path)) : undefined;
    const prompt = assemblePrompt(
        buildDocument(format, chosen, { tree, ranges }).content,
        system,
        task
    );

    // the app's rule: whole files were counted already, so only the rest of the prompt is
    const tokenMap = Object.fromEntries(selected.map((s, i) => [chosen[i].path, s.tokens]));
    const toCount = promptCount(prompt, format, chosen, {
        tree,
        ranges,
        tokenMap,
        systemPrompt: system,
        task
    });
    const tokens = countText(toCount.text) + toCount.known;

    const piled = selected.map(({ file, reason, tokens: fileTokens }, i): PiledFile => {
        const path = chosen[i].path;
        const range = ranges[path];
        if (!range) return { path, tokens: fileTokens, size: file.size, reason };
        const slice = sliceLines(file.content, range);
        return {
            path,
            tokens: countText(slice.content),
            size: file.size,
            lines: { start: slice.start, end: slice.end },
            reason
        };
    });

    // the selected files themselves, so findSecrets' per-file cache is reused
    const secrets = findSecrets(selected.map((s) => s.file)).map(({ path, kind }) => ({
        path: out(path),
        kind
    }));
    const warnings = [
        ...(extra.warnings ?? []),
        ...chosen
            .filter((file) => isSecretPath(file.path))
            .map((file) => `${file.path} usually holds credentials, and is in the prompt.`)
    ];

    return {
        prompt,
        format,
        tokens,
        files: piled,
        skipped,
        secrets,
        budget: budgetFor(options, tokens),
        warnings
    };
}
