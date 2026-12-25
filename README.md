# CodePiler

**Ask AI about your code with only the files that matter.**

[![CI](https://github.com/noobCoderVP/codepiler/actions/workflows/lint.yml/badge.svg?branch=master)](https://github.com/noobCoderVP/codepiler/actions/workflows/lint.yml) [![npm version](https://img.shields.io/npm/v/codepiler.svg)](https://www.npmjs.com/package/codepiler) [![Node version](https://img.shields.io/node/v/codepiler.svg)](https://nodejs.org) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Pick the files your question is about, see what each one costs in tokens, and copy one clean prompt into ChatGPT, Claude, Gemini or any other AI. Use it in your browser or your terminal.

- **Private**: your code is never uploaded. No backend, no account, no tracking
- **Focused**: add a file and everything it imports in one step, and drop the files that bloat the prompt
- **Safe**: `.env` files and keys are left out, and you're warned about keys left in the code
- **Free and open source**, under the MIT license

**[Open the app](https://codepiler.in/app) · [Docs](https://codepiler.in/docs) · [npm package](https://www.npmjs.com/package/codepiler)**

[![CodePiler in use: open the sample project, see the token count of every file, tick three files, type a question and copy one prompt](.github/media/demo.gif)](https://codepiler.in/app)

## Try it now

**In your browser:** open **[codepiler.in/app](https://codepiler.in/app)** and drop in a folder, a zip or a public GitHub link. No project handy? Click **Try a sample project**.

**In your terminal:** run this in your project. It needs Node 22 or later and no install:

```bash
npx codepiler src --copy -t "Explain how this project works"
```

The code and your question are now on the clipboard, ready to paste into your AI.

## Why CodePiler

An AI's answer is only as good as the code it sees. Copy files by hand and you miss the one that matters. Paste the whole repository and your question is buried. Let an agent search, and it re-reads everything so far at every step, which you pay for in tokens.

CodePiler hands over the right files at once:

![Tokens read to answer the same question with the same AI: 81,587 when an agent searched the project on its own, 13,063 when CodePiler gave it five files](.github/media/fewer-tokens.png)

Both ways gave a complete answer in about the same time. This is one project and one question, so your numbers will differ. [How it was measured](scripts/clips/plans/7-youtube.md#what-was-measured).

## What you can do with it

| You want to                                  | Run                                                                   |
| -------------------------------------------- | --------------------------------------------------------------------- |
| Understand a new project                     | `npx codepiler src -t architecture-diagram --copy`                    |
| Ask about a file and the files it imports    | `npx codepiler src/api.ts --deps --copy -t "Why does this fail?"`     |
| Review only the files you changed            | `git diff --name-only \| npx codepiler --stdin -t code-review --copy` |
| Check for security problems                  | `npx codepiler src -t security-review --copy`                         |
| See each file's tokens, and whether they fit | `npx codepiler ls src --model opus`                                   |
| Fail a CI job on a secret or a large prompt  | `npx codepiler src --budget 200k --strict -o prompt.txt`              |

Change `src` to your own folder. Prefer clicking to typing? [The app](https://codepiler.in/app) has the same tasks, imports and token counts.

[![Listing a project's files with their tokens in a terminal, then writing a prompt to a file with one command](.github/media/terminal.gif)](https://codepiler.in/docs/cli)

It also works as a library (`npm i codepiler`):

```ts
import { pile } from "codepiler";

const { prompt, tokens } = await pile({ paths: ["src"], task: "Find the race condition." });
```

Every option is in the [package README](packages/codepiler/README.md) and the [CLI docs](https://codepiler.in/docs/cli).

## Features

### Choose the right files

- **Token counts** on every file and folder, before you select anything
- **By size view**: the biggest files first, to find and drop what bloats a prompt
- **Imports**: right-click a file to add the files it imports, or the files that import it. Reads JavaScript, TypeScript, Vue, Svelte, CSS, HTML, Python, Go, Rust, C/C++, PHP and Ruby
- **Search and filters** by name, file type or token range, then select everything shown
- **Clutter left out**: `node_modules`, build output, binaries, lockfiles, files over 200 KB and anything in your `.gitignore`

[![Right-clicking a file and adding the files it imports to the prompt](.github/media/imports.gif)](https://codepiler.in/app)

### Build the prompt

- **Presets**: 12 system prompts by language and 19 tasks, all editable
- **Token budget**: compare the whole prompt with the context window of 18 models from Anthropic, OpenAI, Google and open-weights makers. Counts use OpenAI's `o200k_base` tokenizer, so they are close estimates for other models
- **Four formats**: text, Markdown, XML and JSON, with an optional tree of the project
- **Edit before you copy**: open files in tabs and change them; nothing is written to disk
- **Saved sessions**: keep a project, your selection and your instructions in the browser, and restore them in one click
- **Keyboard first**: press `?` in the app for every shortcut

[![Picking a JavaScript / TypeScript system prompt and the Find and fix bugs task, which wrap the code in the prompt](.github/media/presets.gif)](https://codepiler.in/app)

<details>
<summary><b>All the presets</b></summary>

**System prompts:** JavaScript / TypeScript, Python, Java / Spring, Go, Rust, C++, PHP / Laravel, Ruby / Rails, Swift / iOS, Kotlin / Android, React / Next.js, General / Polyglot

**Tasks:** Modularize the codebase, Apply OOP principles, Write unit tests, Performance audit, Security review, Refactor for readability, Add TypeScript types, Document the code, Create an architecture diagram, Find and fix bugs, Convert to functional style, Optimize for scalability, Add logging & observability, Accessibility audit, Dependency audit, Eliminate dead code, Generate API documentation, Internationalization (i18n) audit, Code review

</details>

### Turn a project into a diagram

The architecture diagram task asks your AI for a web page you can click through: the parts of the project, how they connect, and which files to read first. An AI drew this one from a CodePiler prompt:

![An architecture diagram of a project, drawn by an AI: boxes for each part of the code, with arrows between them](.github/media/architecture-diagram.png)

## Your code stays yours

- **Nothing is uploaded.** The app reads your files inside the browser, and the command line reads them on your computer. You choose which AI gets the prompt.
- **GitHub links** are the only time your project's files come over the network: they are downloaded straight from GitHub to you.
- **Secret files are never imported by the app**: `.env` files, private keys, `.npmrc`, `credentials.json` and similar. The command line skips them unless you ask for them.

[![Opening a project with secrets in it: .env and key files are skipped, and an access key left in the code is flagged](.github/media/secrets.gif)](https://codepiler.in/app)

## Run the app locally

```bash
git clone https://github.com/noobCoderVP/codepiler.git
cd codepiler
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

For a production build:

```bash
npm run build
npm start
```

It's built with Next.js, TypeScript, Tailwind CSS, Zustand and the Monaco editor. [CONTRIBUTING.md](CONTRIBUTING.md#project-architecture) explains how the code is organized.

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup, architecture and the pull request process.

- Found a bug or have an idea? [Open an issue](https://github.com/noobCoderVP/codepiler/issues/new/choose).
- For anything bigger than a small fix, open an issue first so we can agree on the approach.
- Security problem? Please report it privately, see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
