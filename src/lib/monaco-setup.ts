"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { loader } from "@monaco-editor/react";
import type * as Monaco from "monaco-editor";
import { createLanguageDetector, createPathMatchers } from "./languages";
import { buildPromptLanguages } from "./prompt-languages";
import { EditorStatus, EditorStatusMap, useViewerStore } from "@/store/viewer-store";
import { selectionLines } from "./line-range";
import { countTokensBatch } from "./token-count";

/** Selections longer than this (in characters) show their size but aren't counted. */
const MAX_COUNTED_SELECTION = 1_000_000;

/** Models of open files use this scheme, so they can be told apart from the prompt's model. */
export const FILE_SCHEME = "codepiler";

/**
 * The editor version downloaded from jsDelivr. It must equal the installed monaco-editor, whose
 * types the code is checked against; a test fails when the two differ.
 */
export const MONACO_VERSION = "0.58.0";

// The loader would otherwise download the version it was built with, which falls behind the
// installed one and its security fixes. Every editor imports this module, so this is set
// before one starts.
loader.config({
    paths: { vs: `https://cdn.jsdelivr.net/npm/monaco-editor@${MONACO_VERSION}/min/vs` }
});

let monacoInstance: typeof Monaco | null = null;
let detectLanguage: ((path: string, firstLine?: string) => string) | null = null;

/** The editor's language for a file, once the editor has loaded. */
export function languageForPath(path: string, content: string) {
    const end = content.indexOf("\n");
    const firstLine = end === -1 ? content : content.slice(0, end);
    return detectLanguage?.(path, firstLine) ?? "plaintext";
}

/** The model URI of an open file. Each path segment is encoded, so "#" or "?" in a name stay part of it. */
export function fileUri(path: string) {
    return `${FILE_SCHEME}:/${path.split("/").map(encodeURIComponent).join("/")}`;
}

export function pathFromUri(uri: Monaco.Uri) {
    return uri.path.replace(/^\//, "");
}

/** The loaded editor, or null before it has loaded. */
export function getMonaco() {
    return monacoInstance;
}

/**
 * Disposes the models of files no longer open anywhere, with their undo history. File editors
 * keep their models when they unmount, since another editor may still be showing the same one.
 */
export function releaseClosedModels(open: Set<string>) {
    for (const model of monacoInstance?.editor.getModels() ?? []) {
        if (model.uri.scheme === FILE_SCHEME && !open.has(pathFromUri(model.uri))) {
            model.dispose();
        }
    }
}

/** Sets a file's indent width, or with "auto" takes it from the file's own indentation. */
export function applyTabSize(model: Monaco.editor.ITextModel, size: "auto" | number) {
    if (size === "auto") model.detectIndentation(true, 4);
    else model.updateOptions({ tabSize: size, indentSize: size });
}

/** One-time setup once the editor has loaded: languages, and checks that suit loose files. */
function setup(monaco: typeof Monaco) {
    const languages = monaco.languages.getLanguages();
    detectLanguage = createLanguageDetector(languages);

    for (const { id, definition } of buildPromptLanguages(createPathMatchers(languages))) {
        monaco.languages.register({ id });
        monaco.languages.setMonarchTokensProvider(id, definition);
    }

    // Each file is opened alone, without the rest of its project, so "Cannot find module"
    // and type errors would be wrong. Syntax errors are still shown.
    const ts = monaco.typescript;
    if (ts) {
        for (const defaults of [ts.typescriptDefaults, ts.javascriptDefaults]) {
            defaults.setDiagnosticsOptions({
                noSemanticValidation: true,
                noSyntaxValidation: false
            });
            defaults.setCompilerOptions({
                ...defaults.getCompilerOptions(),
                jsx: ts.JsxEmit.Preserve,
                allowJs: true,
                allowNonTsExtensions: true,
                target: ts.ScriptTarget.ESNext
            });
        }
    }
    // JSON's colors come from its language service, which only starts once a JSON model
    // exists; the prompt highlights JSON files inside its own model, so start it here
    monaco.editor.createModel("", "json").dispose();

    // config files such as tsconfig.json commonly have comments and trailing commas
    monaco.json?.jsonDefaults.setDiagnosticsOptions({
        validate: true,
        allowComments: true,
        trailingCommas: "ignore",
        enableSchemaRequest: false
    });

    monacoInstance = monaco;
}

type LoadStatus = "loading" | "ready" | "failed";
let loadStatus: LoadStatus = "loading";
let loadStarted = false;
const listeners = new Set<() => void>();

function startLoading() {
    if (loadStarted) return;
    loadStarted = true;

    const finish = (status: LoadStatus) => {
        loadStatus = status;
        listeners.forEach((listener) => listener());
    };

    loader.init().then(
        (monaco) => {
            setup(monaco);
            finish("ready");
        },
        () => finish("failed")
    );
}

/** Loads the editor (from jsDelivr) once per page, and reports whether it is ready or failed. */
export function useMonacoStatus(): LoadStatus {
    useEffect(startLoading, []);
    return useSyncExternalStore(
        (listener) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        () => loadStatus,
        () => "loading"
    );
}

const themeName = (dark: boolean) => (dark ? "codepiler-dark" : "codepiler-light");

/**
 * Defines the editor theme from the site's CSS color tokens, so the editor matches the
 * panels around it instead of using Monaco's own greys. Monaco only accepts hex colors.
 */
function defineTheme(monaco: typeof Monaco, dark: boolean) {
    const css = getComputedStyle(document.documentElement);
    const hex = (name: string) => {
        const value = css.getPropertyValue(name).trim();
        return /^#[0-9a-f]{6}$/i.test(value) ? value : undefined;
    };
    const colors: Record<string, string | undefined> = {
        "editor.background": hex("--surface"),
        "editorGutter.background": hex("--surface"),
        "minimap.background": hex("--surface"),
        "editorStickyScroll.background": hex("--surface"),
        "editorLineNumber.foreground": hex("--text-secondary"),
        "editorLineNumber.activeForeground": hex("--text-primary"),
        "editor.selectionBackground": hex("--accent") && `${hex("--accent")}40`,
        "scrollbarSlider.background": hex("--border") && `${hex("--border")}aa`
    };

    monaco.editor.defineTheme(themeName(dark), {
        base: dark ? "vs-dark" : "vs",
        inherit: true,
        rules: [],
        colors: Object.fromEntries(
            Object.entries(colors).filter((entry): entry is [string, string] => !!entry[1])
        )
    });
}

/**
 * The editor theme for the site's light or dark mode. `beforeMount` defines both names before
 * an editor is created; the other theme's colors can only be read once the page has switched
 * to it, so it starts as a placeholder and is defined properly after a switch.
 */
export function useEditorTheme() {
    const { resolvedTheme } = useTheme();
    const dark = resolvedTheme === "dark";

    useEffect(() => {
        const monaco = monacoInstance;
        if (!monaco) return;

        // re-read the tokens once the page has the new theme's class
        const frame = window.requestAnimationFrame(() => {
            defineTheme(monaco, dark);
            monaco.editor.setTheme(themeName(dark));
        });
        return () => window.cancelAnimationFrame(frame);
    }, [dark]);

    const beforeMount = (monaco: typeof Monaco) => {
        defineTheme(monaco, dark);
        monaco.editor.defineTheme(themeName(!dark), {
            base: dark ? "vs" : "vs-dark",
            inherit: true,
            rules: [],
            colors: {}
        });
    };

    return { theme: themeName(dark), beforeMount };
}

/**
 * Publishes an editor's cursor, language, line endings and indentation for the status bar.
 * `reports` tells whether this editor speaks for `source` right now, when several could.
 * Returns a function to call when it starts to, and one to stop tracking.
 */
export function trackStatus(
    editor: Monaco.editor.IStandaloneCodeEditor,
    monaco: typeof Monaco,
    source: keyof EditorStatusMap,
    reports: () => boolean = () => true
) {
    let countTimer: ReturnType<typeof setTimeout> | undefined;

    const report = () => {
        if (!reports()) return;
        const model = editor.getModel();
        const position = editor.getPosition();
        if (!model || !position) return;

        const range = editor.getSelection();
        const chars = range && !range.isEmpty() ? model.getValueLengthInRange(range) : 0;
        const lines = range && selectionLines(range);
        const selection =
            chars && lines ? { lines: lines.end - lines.start + 1, chars, tokens: null } : null;

        const id = model.getLanguageId();
        const language = monaco.languages.getLanguages().find((lang) => lang.id === id);
        const { insertSpaces, tabSize } = model.getOptions();
        const status: EditorStatus = {
            line: position.lineNumber,
            column: position.column,
            language: id.startsWith("codepiler-") ? "Prompt" : (language?.aliases?.[0] ?? id),
            eol: model.getEOL() === "\r\n" ? "CRLF" : "LF",
            indent: insertSpaces ? `Spaces: ${tabSize}` : `Tab size: ${tabSize}`,
            selection
        };

        useViewerStore.setState((state) => ({
            editorStatus: { ...state.editorStatus, [source]: status }
        }));

        // the selection's tokens, counted in the background once it stops changing
        clearTimeout(countTimer);
        if (!selection || chars > MAX_COUNTED_SELECTION) return;
        countTimer = setTimeout(() => {
            const text = model.getValueInRange(range!);
            void countTokensBatch([text]).then(([tokens]) => {
                useViewerStore.setState((state) => {
                    const current = state.editorStatus[source];
                    // a later selection has replaced this one meanwhile
                    if (current?.selection !== selection) return state;
                    return {
                        editorStatus: {
                            ...state.editorStatus,
                            [source]: { ...current, selection: { ...selection, tokens } }
                        }
                    };
                });
            });
        }, 200);
    };

    report();
    const subscriptions = [
        editor.onDidChangeCursorSelection(report),
        editor.onDidChangeModel(report),
        editor.onDidChangeModelLanguage(report),
        editor.onDidChangeModelOptions(report)
    ];

    const stop = () => {
        clearTimeout(countTimer);
        subscriptions.forEach((subscription) => subscription.dispose());
        if (!reports()) return;
        useViewerStore.setState((state) => ({
            editorStatus: { ...state.editorStatus, [source]: null }
        }));
    };

    return { report, stop };
}
