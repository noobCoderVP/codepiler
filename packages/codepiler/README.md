# codepiler

Turn the files of a project into one prompt for an AI model, from the terminal or from code.

**[Website](https://codepiler.in) · [Docs](https://codepiler.in/docs/cli) · [GitHub](https://github.com/noobcodervp/codepiler)**

## Quick start

No install needed:

```bash
npx codepiler src -t code-review > prompt.md
```

That reads every text file in `src`, skips dependencies, build output, binaries and secret files,
follows your `.gitignore`, adds the code review task, and writes one prompt you can paste into
ChatGPT, Claude, Gemini or any other model.

[![Listing a project's files with their tokens in a terminal, then writing a prompt to a file with one command](https://raw.githubusercontent.com/noobcodervp/codepiler/master/.github/media/terminal.gif)](https://codepiler.in/docs/cli)

## Install

```bash
npm i -g codepiler   # the codepiler command
npm i codepiler      # the library
```

Node 22 or later.

## Everyday commands

```bash
# the whole project, to the clipboard
codepiler . --copy

# only src, without tests, as Markdown
codepiler src --exclude "**/*.test.ts" -f markdown -o prompt.md

# one function and the files it imports
codepiler src/api.ts:40-90 --deps -t "Why does this request time out?"

# the files you changed
git diff --name-only | codepiler --stdin -t code-review

# a preset's text, to edit and reuse
codepiler presets security-review > review.md
codepiler src -t @review.md

# will it fit?
codepiler ls src --model opus

# in CI: fail when the prompt holds a secret or is over budget
codepiler src --budget 200k --strict -o prompt.txt
```

The prompt goes to **stdout**; the summary and warnings go to **stderr**, so pipes and
redirects get only the prompt.

## CLI reference

```
codepiler [paths...] [options]     build a prompt (default command)
codepiler ls [paths...] [options]  show what would be included
codepiler presets [slug]           list presets, or print one preset's text
codepiler models                   list model budgets
codepiler --help | -h, --version | -v
```

### Sources

| Argument                                        | Meaning                                                                   |
| ----------------------------------------------- | ------------------------------------------------------------------------- |
| _(none)_                                        | the current folder                                                        |
| `src lib`                                       | these folders                                                             |
| `src/auth.ts`                                   | this file                                                                 |
| `"src/**/*.ts"`                                 | a glob (quoted, so the shell doesn't expand it)                           |
| `src/auth.ts:10-50`, `src/auth.ts:42`           | only those lines of the file                                              |
| `project.zip`                                   | the files in a zip                                                        |
| `https://github.com/owner/repo[/tree/ref/path]` | a public GitHub repo or folder; uses `GITHUB_TOKEN` for a higher limit    |
| `--stdin`                                       | also read paths from stdin, one per line (blank lines and `#` ignored)    |
| `--root <dir>`                                  | the project folder (default: the current folder); paths must be inside it |

One source per run: a folder (with any files, folders and globs inside it), a zip, or a GitHub
link. After a zip or a GitHub link, other paths are folders and globs inside it.

### Filters (on by default, as in the app)

| Default                                                                                  | Option to change it                       |
| ---------------------------------------------------------------------------------------- | ----------------------------------------- |
| Skip dependency and build folders (`node_modules`, `.git`, `dist`, `build`, `target`, …) | `--no-default-ignore`                     |
| Skip binary, media, font, archive, lock and minified files                               | `--no-default-ignore`                     |
| Skip files over 200 KB                                                                   | `--max-file-size <size>` (`500kb`, `1mb`) |
| Follow every `.gitignore`                                                                | `--no-gitignore`                          |
| Skip secret files (`.env`, keys, `.aws/credentials`; `.env.example` is kept)             | `--include-secret-files` (warns for each) |

Zips and GitHub repos are read with the default filters; the options above can only make them
stricter.

### Selection

| Option                                        | Example                        |
| --------------------------------------------- | ------------------------------ |
| `--include <glob>` (repeatable)               | `--include "src/**"`           |
| `--exclude <glob>` (repeatable)               | `--exclude "**/*.test.ts"`     |
| `--ext <list>` / `--exclude-ext <list>`       | `--ext ts,tsx`                 |
| `--min-tokens <n>` / `--max-tokens <n>`       | `--max-tokens 5k`              |
| `--grep <text>`                               | `--grep useAuth`               |
| `--regex`, `--case-sensitive`, `--whole-word` | `--grep "fetch\(" --regex`     |
| `--deps [depth]`                              | `src/api.ts --deps 2`          |
| `--dependents [depth]`                        | `src/lib/auth.ts --dependents` |
| `--lines <path>:<a>-<b>` (repeatable)         | `--lines src/a.ts:10-50`       |

Paths given and `--include` must both match. Files added by `--deps` (the files the selection
imports) or `--dependents` (the files that import it) still pass the filters, but not the
selection options. Imports are read for JS/TS (with `tsconfig` aliases), CSS, HTML, Python, Go,
Rust, C/C++, PHP and Ruby.

### Prompt

| Option                                   | Notes                                                                                      |
| ---------------------------------------- | ------------------------------------------------------------------------------------------ |
| `-f, --format text\|markdown\|xml\|json` | Default `text`. Without it, an `--out` ending in `.md`, `.xml`, `.json` or `.txt` decides. |
| `--tree`                                 | Puts a tree of the chosen files before them.                                               |
| `-s, --system <preset\|@file\|text>`     | Repeatable; the parts are joined with a blank line.                                        |
| `-t, --task <preset\|@file\|text>`       | Repeatable; the parts are joined with a blank line.                                        |
| `--root-name`                            | Starts every path with the project folder's name, as the app does.                         |

A `--system` or `--task` value is a preset of that kind if it matches a slug, the contents of a
file if it starts with `@`, and the text itself otherwise.

### Budget

| Option               | Behaviour                                                                                  |
| -------------------- | ------------------------------------------------------------------------------------------ |
| `-m, --model <name>` | Compare the total with a model's context window. A unique part of the name works (`opus`). |
| `--budget <n>`       | A limit of your own (`200k`, `1m`, `150000`). Wins over `--model`.                         |
| `--strict`           | Exit 2 when over budget or a secret was found (the prompt is still written).               |

Every run scans the chosen files for keys and tokens (AWS, GitHub, Stripe, Slack, Google, private
keys, `sk-…` API keys) and warns on stderr.

### Output

| Option                    | Behaviour                                                                         |
| ------------------------- | --------------------------------------------------------------------------------- |
| _(default)_               | The prompt to stdout, with nothing added.                                         |
| `-o, --out <file>`        | Write to a file (folders are created). The file itself is left out of the prompt. |
| `-c, --copy`              | Copy to the clipboard. With `--out`, does both.                                   |
| `--json`                  | Print the result as JSON instead of the prompt.                                   |
| `-q, --quiet`             | No summary on stderr. Warnings still print.                                       |
| `--no-color` / `NO_COLOR` | No colour on stderr.                                                              |

`--copy` uses the system's own command: `clip` on Windows, `pbcopy` on macOS, `wl-copy`, `xclip`
or `xsel` on Linux.

### `ls`, `presets`, `models`

- `codepiler ls` takes the same options and lists each file with its tokens and why it's in.
  `--tree` shows folder totals, `--skipped` lists what was left out and why, `--json` prints JSON.
- `codepiler presets` lists every preset; `--system` or `--task` shows one kind;
  `codepiler presets <slug>` prints a preset's full text.
- `codepiler models` lists the models `--model` knows, with their context sizes.

All three accept `--json`.

### Exit codes

| Code | Meaning                                                         |
| ---- | --------------------------------------------------------------- |
| 0    | Success                                                         |
| 1    | Usage error, unreadable source, no files matched, unknown model |
| 2    | A `--strict` check failed                                       |

## Presets

System prompts (`-s`): `javascript-typescript`, `python`, `java-spring`, `go`, `rust`, `cpp`,
`php-laravel`, `ruby-rails`, `swift-ios`, `kotlin-android`, `react-nextjs`, `general`.

Tasks (`-t`): `modularize-codebase`, `apply-oop-principles`, `write-unit-tests`,
`performance-audit`, `security-review`, `refactor-for-readability`, `add-typescript-types`,
`document-the-code`, `architecture-diagram`, `find-and-fix-bugs`, `convert-to-functional-style`,
`optimize-for-scalability`, `add-logging-observability`, `accessibility-audit`,
`dependency-audit`, `eliminate-dead-code`, `generate-api-documentation`, `i18n-audit`,
`code-review`.

`codepiler presets` shows a line about each, and `codepiler presets <slug>` prints the full text.

## Library

ESM only, with types.

### `pile()` (Node)

```ts
import { pile, getPreset } from "codepiler";

const result = await pile({
    root: "./my-project", // default: the current folder
    paths: ["src"], // files, folders, globs, "src/a.ts:10-50"; default: everything
    exclude: ["**/*.test.ts"],
    deps: 1,
    format: "markdown",
    tree: true,
    system: getPreset("python")!.prompt,
    task: "Find the race condition in the job queue.",
    model: "Claude Opus 5.5"
});

console.log(result.prompt);
console.log(result.tokens, result.budget, result.secrets);
```

`root` can also be a `.zip` file or a GitHub link (pass `token` for GitHub's higher limit).

### `pileFiles()` (any runtime)

`codepiler/core` never touches the file system, so it runs in Node, browsers, edge functions,
Deno and Bun:

```ts
import { pileFiles } from "codepiler/core";

const { prompt, tokens } = pileFiles([{ path: "server/routes.ts", content: "…" }], {
    format: "xml",
    ranges: { "server/routes.ts": { start: 10, end: 80 } }
});
```

It applies the same filters (by name) and any `.gitignore` files among the files you pass.

### The result

```ts
type PileResult = {
    prompt: string;
    format: "text" | "json" | "xml" | "markdown";
    tokens: number;
    files: { path; tokens; size; lines?; reason: "selected" | "dependency" | "dependent" }[];
    skipped: {
        path;
        reason:
            | "ignored-folder"
            | "binary"
            | "too-large"
            | "secret-file"
            | "gitignore"
            | "filtered";
    }[];
    secrets: { path; kind }[];
    budget: { name; limit; over } | null;
    warnings: string[];
};
```

### Building blocks

From `codepiler` (and, except the readers, from `codepiler/core`):

| Export                                                 | What it does                                           |
| ------------------------------------------------------ | ------------------------------------------------------ |
| `readProject(root, options)`                           | a folder's text files and what was skipped (Node only) |
| `readZip(pathOrBytes, options)`                        | a zip's text files (Node only)                         |
| `readGitHub(url, options)`                             | a public GitHub repo's text files (Node only)          |
| `buildDocument(format, files, { tree, ranges })`       | the files in one format                                |
| `buildProjectTree(paths)`                              | the indented tree `--tree` adds                        |
| `assemblePrompt(code, system, task)`                   | system prompt, code and task, with blank lines between |
| `countTokens(text)`                                    | the token count every total uses                       |
| `findSecrets(files)`                                   | files whose content looks like it holds a credential   |
| `findDependencies(files, start, { depth, direction })` | imports (`"imports"`) or importers (`"importedBy"`)    |
| `SYSTEM_PRESETS`, `TASK_PRESETS`, `getPreset(slug)`    | the presets                                            |
| `MODEL_PRESETS`, `findModel(name)`                     | the models and their context windows                   |
| `FORMAT_EXTENSIONS`                                    | the file extension of each format                      |

### Errors

Failures throw `CodepilerError`, whose message is written for people and whose `code` is one of
`NO_FILES`, `BAD_SOURCE`, `MIXED_SOURCES`, `BAD_OPTION`, `UNKNOWN_MODEL`, `GITHUB` or `ABORTED`.

## Privacy

codepiler reads only what you point it at and sends nothing anywhere: no telemetry, no update
checks. The one network use is reading a public GitHub repo when you pass a GitHub link.

## Same as the website

The CLI and the library build prompts with the same code as [codepiler.in](https://codepiler.in).
The same files and settings give the same prompt in all three (use `--root-name` to start paths
with the folder name, as the app does), so you can move between them.

## License

MIT
