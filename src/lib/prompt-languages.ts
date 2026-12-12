import type * as Monaco from "monaco-editor";
import type { PathMatcher } from "./languages";
import type { ViewerFormat } from "./viewer-formatters";

type Rule = Monaco.languages.IMonarchLanguageRule;

/**
 * Editor languages for the combined prompt. Each one finds the file headers that
 * viewer-formatters writes and highlights the code under each header in that file's own
 * language. JSON keeps the code inside strings, so it stays plain JSON.
 */
export const PROMPT_LANGUAGES: Record<ViewerFormat, string> = {
    text: "codepiler-prompt-text",
    xml: "codepiler-prompt-xml",
    markdown: "codepiler-prompt-markdown",
    json: "json"
};

const PLAIN = "plaintext";

/** A file of an unknown kind still gets a section, highlighted as plain text. */
const withPlain = (matchers: PathMatcher[]) => [...matchers, { id: PLAIN, pattern: ".*" }];

/** `===== FILE: path =====` headers, each followed by the file's lines. */
function textLanguage(matchers: PathMatcher[]): Monaco.languages.IMonarchLanguage {
    return {
        defaultToken: "",
        ignoreCase: true,
        tokenizer: {
            root: [
                ...withPlain(matchers).map(
                    ({ id, pattern }): Rule => [
                        new RegExp(`^===== FILE: ${pattern} =====$`),
                        { token: "keyword", next: "@code", nextEmbedded: id }
                    ]
                ),
                [/^===== .* =====$/, "keyword"],
                [/.+/, ""]
            ],
            // the embedded language runs until the next header
            code: [
                [
                    /^===== FILE: .* =====$/,
                    { token: "@rematch", next: "@pop", nextEmbedded: "@pop" }
                ]
            ]
        }
    };
}

/** `<file path="…">` elements, each holding the file in a CDATA section on lines of its own. */
function xmlLanguage(matchers: PathMatcher[]): Monaco.languages.IMonarchLanguage {
    return {
        defaultToken: "",
        ignoreCase: true,
        tokenizer: {
            root: [
                ...withPlain(matchers).map(
                    ({ id, pattern }): Rule => [
                        new RegExp(`^\\s*<file path="${pattern}">$`),
                        { token: "tag", next: `@file.${id}` }
                    ]
                ),
                [/<\/?[\w-]+[^>]*>/, "tag"],
                [/<!\[CDATA\[|\]\]>/, "delimiter.cdata"],
                [/[^<\]]+/, ""],
                [/./, ""]
            ],
            // $S2 is the file's language, carried in the state name
            file: [
                [
                    /^<!\[CDATA\[$/,
                    { token: "delimiter.cdata", next: "@code.$S2", nextEmbedded: "$S2" }
                ],
                [/^\]\]>$/, "delimiter.cdata"],
                [/^\s*<\/file>$/, { token: "tag", next: "@pop" }],
                [/.+/, ""]
            ],
            code: [[/^\]\]>$/, { token: "@rematch", next: "@pop", nextEmbedded: "@pop" }]]
        }
    };
}

/** `## path` headings, each followed by the file in a fenced block. */
function markdownLanguage(matchers: PathMatcher[]): Monaco.languages.IMonarchLanguage {
    return {
        defaultToken: "",
        ignoreCase: true,
        tokenizer: {
            root: [
                ...withPlain(matchers).map(
                    ({ id, pattern }): Rule => [
                        new RegExp(`^## ${pattern}$`),
                        { token: "keyword", next: `@file.${id}` }
                    ]
                ),
                [/^#+ .*$/, "keyword"],
                // the project tree's fenced block
                [/^(`{3,}).*$/, { token: "string", next: "@fence.$1" }],
                [/.+/, ""]
            ],
            // $S2 is the file's language
            file: [
                [/^(`{3,}).*$/, { token: "string", next: "@code.$1.$S2", nextEmbedded: "$S2" }],
                [/^## /, { token: "@rematch", next: "@pop" }],
                [/.+/, ""]
            ],
            // $S2 is the opening fence and $S3 the language. Any line of backticks stops the
            // embedded language, which can only stop by a rule of its own, and `close` decides:
            // the fence ends the block, while a shorter run is the file's own and goes back in.
            code: [
                [/^`{3,}$/, { token: "@rematch", switchTo: "@close.$S2.$S3", nextEmbedded: "@pop" }]
            ],
            close: [
                [
                    /^`{3,}$/,
                    {
                        cases: {
                            "$#==$S2": { token: "string", next: "@pop" },
                            "@default": {
                                token: "string",
                                switchTo: "@code.$S2.$S3",
                                nextEmbedded: "$S3"
                            }
                        }
                    }
                ]
            ],
            fence: [
                [
                    /^`{3,}$/,
                    { cases: { "$#==$S2": { token: "string", next: "@pop" }, "@default": "" } }
                ],
                [/.+/, ""]
            ]
        }
    };
}

/** The prompt languages to register, built from the editor's own languages. */
export function buildPromptLanguages(matchers: PathMatcher[]) {
    return [
        { id: PROMPT_LANGUAGES.text, definition: textLanguage(matchers) },
        { id: PROMPT_LANGUAGES.xml, definition: xmlLanguage(matchers) },
        { id: PROMPT_LANGUAGES.markdown, definition: markdownLanguage(matchers) }
    ];
}
