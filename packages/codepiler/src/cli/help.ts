import { Command } from "./args";

// Written by hand: generated help reads badly.

const MAIN = `codepiler: turn the files of a project into one prompt for an AI model.

Usage
  codepiler [paths...] [options]      build a prompt (to stdout)
  codepiler ls [paths...] [options]   show what would be included
  codepiler presets [slug]            list presets, or print one
  codepiler models                    list model context sizes

Sources
  paths                    folders, files, quoted globs, file:10-50 for lines (default: .)
  project.zip              the files in a zip
  https://github.com/o/r   a public GitHub repo or /tree/ref/folder (uses GITHUB_TOKEN)
  --stdin                  also read paths from stdin, one per line
  --root <dir>             the project folder (default: the current folder)

Filters (on by default, as in the app)
  --no-default-ignore      keep dependency/build folders, binary and minified files
  --no-gitignore           don't follow .gitignore files
  --max-file-size <size>   skip larger files (default 200kb)
  --include-secret-files   keep .env, keys and other secret files (warns for each)

Selection
  --include <glob>         only matching files (repeatable)
  --exclude <glob>         leave matching files out (repeatable)
  --ext <list>             only these extensions, e.g. ts,tsx
  --exclude-ext <list>     leave these extensions out
  --min-tokens <n>         only files with at least n tokens (5k, 1.5m)
  --max-tokens <n>         only files with at most n tokens
  --grep <text>            only files that contain the text
  --regex, --case-sensitive, --whole-word   how --grep matches
  --deps [depth]           add the files the selection imports (depth 1)
  --dependents [depth]     add the files that import the selection
  --lines <path:a-b>       only these lines of a file (repeatable)

Prompt
  -f, --format <name>      text (default), markdown, xml or json
  --tree                   put a tree of the chosen files first
  -s, --system <value>     system prompt: a preset slug, @file or text (repeatable)
  -t, --task <value>       task: a preset slug, @file or text (repeatable)
  --root-name              start every path with the project folder's name

Budget
  -m, --model <name>       compare the total with a model's context window
  --budget <n>             compare with your own limit (wins over --model)
  --strict                 exit 2 when over budget or secrets were found

Output
  -o, --out <file>         write to a file (its extension sets the format)
  -c, --copy               copy to the clipboard
  --json                   print the result as JSON
  -q, --quiet              no summary on stderr (warnings still print)
  --no-color               no colour on stderr
  -h, --help, -v, --version

Examples
  codepiler src -t code-review > prompt.md
  codepiler . --exclude "**/*.test.ts" --copy
  codepiler src/api.ts --deps 2 -t "Why does this time out?"
  git diff --name-only | codepiler --stdin -t code-review
  codepiler ls --model opus

Run "codepiler <command> --help" for ls, presets and models.
`;

const LS = `codepiler ls: show what would be included, without building the prompt.

Usage
  codepiler ls [paths...] [options]

Takes the same sources, filters, selection and budget options as the default command, and
prints each file with its tokens and why it's in (selected, dependency, dependent).

Options
  --tree         a tree with folder totals
  --skipped      the files left out, grouped by reason
  --sort <order>  path (default) or tokens, largest first
  -m, --model, --budget   say whether the prompt fits
  --json         the result as JSON, without the prompt
`;

const PRESETS = `codepiler presets: the app's system and task presets.

Usage
  codepiler presets              slug, label and description of every preset
  codepiler presets --system     system prompts only
  codepiler presets --task       tasks only
  codepiler presets <slug>       print a preset's full text

Options
  --json         as JSON
`;

const MODELS = `codepiler models: the models --model knows, with their context sizes.

Usage
  codepiler models [--json]
`;

export const HELP: Record<Command, string> = {
    pile: MAIN,
    ls: LS,
    presets: PRESETS,
    models: MODELS
};
