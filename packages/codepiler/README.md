# codepiler

**Give your AI the right code in one go.** codepiler merges the files that matter into one prompt, ready to paste into ChatGPT, Claude, Gemini or any other AI.

Free and open source. Runs on your computer. Never uploads your code.

**[Use it in your browser](https://codepiler.in/app) · [Docs](https://codepiler.in/docs/cli) · [GitHub](https://github.com/noobCoderVP/codepiler)**

## Try it now

Open a terminal in your project and run this. There is nothing to install:

```bash
npx codepiler . --copy -t "Explain how this project works"
```

Your code and your question are now on the clipboard. Paste them into your AI. Big project? Replace the `.` with one folder, such as `src`.

[![Listing a project's files with their tokens in a terminal, then writing a prompt to a file with one command](https://raw.githubusercontent.com/noobCoderVP/codepiler/master/.github/media/terminal.gif)](https://codepiler.in/docs/cli)

You need [Node.js](https://nodejs.org) 22 or later. No Node? [Use the website](https://codepiler.in/app): it does the same in your browser.

## Why use it

AI is only as good as the code it sees. Copying files by hand is slow, and it's easy to miss the one that matters. Pasting the whole project buries your question. An AI agent finds the files itself, but it re-reads everything so far at every step, and you pay for that in tokens (the units AI models count and charge by).

codepiler hands over the right files at once:

![Tokens read to answer the same question with the same AI: 81,587 when an agent searched the project on its own, 13,063 when codepiler gave it five files](https://raw.githubusercontent.com/noobCoderVP/codepiler/master/.github/media/fewer-tokens.png)

Those five were the file the question was about, the files it imports, and the file that uses it. To do the same in your project, name one file:

```bash
npx codepiler src/api.ts --deps --dependents --copy -t "Why does this request fail?"
```

Both ways gave a complete answer in about the same time. This is one project and one question, so your numbers will differ. [How it was measured](https://github.com/noobCoderVP/codepiler/blob/master/scripts/clips/plans/7-youtube.md#what-was-measured).

## What you can do with it

| You want to                       | Run                                                                          |
| --------------------------------- | ---------------------------------------------------------------------------- |
| Understand a new project          | `npx codepiler src -t architecture-diagram --copy`                           |
| Find bugs                         | `npx codepiler src -t find-and-fix-bugs --copy`                              |
| Review only the files you changed | `git diff --name-only \| npx codepiler --stdin -t code-review --copy`        |
| Write tests for one file          | `npx codepiler src/api.ts --deps -t write-unit-tests --copy`                 |
| Check for security problems       | `npx codepiler src -t security-review --copy`                                |
| Ask about a public GitHub project | `npx codepiler https://github.com/owner/repo --copy -t "What does this do?"` |
| See which files cost the most     | `npx codepiler ls src`                                                       |

Change `src` to your own folder. `-t` takes one of [19 ready-made tasks](#presets) or your own words in quotes.

### Turn a project into a diagram

The `architecture-diagram` task asks your AI for a web page you can click through: the parts of the project, how they connect, and which files to read first. Save the answer as an `.html` file and open it. An AI drew this one from a codepiler prompt:

![An architecture diagram of a project, drawn by an AI: boxes for each part of the code, with arrows between them](https://raw.githubusercontent.com/noobCoderVP/codepiler/master/.github/media/architecture-diagram.png)

## Your code stays yours

- **Nothing is uploaded.** No account, no tracking. codepiler goes online only when you give it a GitHub link. You choose which AI gets the prompt.
- **Secret files are left out.** `.env` files and keys are skipped, and you get a warning when a key is left in your code.
- **The clutter is left out too.** `node_modules`, build output, images and everything in your `.gitignore`.

## Common questions

**Does codepiler call an AI?** No. It prepares the prompt, and you paste it into the AI you already use.

**Will my project fit?** Run `npx codepiler ls src --model opus` to compare it with a model's limit. If it's too big, pick fewer folders, or one file with `--deps`.

**Do I still need an AI agent?** An agent is great for changing files and running code. codepiler is for questions, reviews and plans, when you know roughly where to look.

**Which languages work?** Any text file. `--deps` follows imports in JavaScript, TypeScript, Python, Go, Rust, C/C++, PHP, Ruby, Dart, CSS and HTML.

## Install it

`npx` always works. If you use it often:

```bash
npm i -g codepiler   # the codepiler command
npm i codepiler      # the library, for your own code
```

---

The rest of this page is the full reference: [more commands](#more-commands) · [every option](#cli-reference) · [presets](#presets) · [library](#library)

## More commands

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

Markdown code fences use `dockerfile` for Dockerfile, `makefile` for Makefile and `ignore` for
`.gitignore`. Other files keep their extension as the language, or a plain fence if they have none.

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
Rust, C/C++, PHP, Ruby and Dart. Dart resolves relative `import`, `export` and `part` URIs; `dart:` and `package:` URIs remain external.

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
            "ignored-folder" | "binary" | "too-large" | "secret-file" | "gitignore" | "filtered";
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
