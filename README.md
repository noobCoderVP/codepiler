# CodePiler

[![CI](https://github.com/noobcodervp/codepiler/actions/workflows/lint.yml/badge.svg)](https://github.com/noobcodervp/codepiler/actions/workflows/lint.yml) [![npm](https://img.shields.io/npm/v/codepiler.svg)](https://www.npmjs.com/package/codepiler) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Ask AI about your code with only the files that matter.**

CodePiler is a free, open-source tool for developers who work with AI. Drop in a project, pick the files your question is about, write the question, and copy one clean prompt into ChatGPT, Claude, Gemini or any other model. Every file is labelled with its path, and you can see the token cost of each one before you include it.

Use it in your browser or from your terminal. Either way there is no backend, no upload and no account: your code stays on your machine.

**[Open the app](https://codepiler.in/app) · [Use it in the terminal](#use-it-from-the-terminal-or-from-code) · [npm package](https://www.npmjs.com/package/codepiler) · [Docs](https://codepiler.in/docs)**

[![CodePiler in use: open the sample project, see the token count of every file, tick three files, type a question and copy one prompt](.github/media/demo.gif)](https://codepiler.in/app)

---

## Why CodePiler

The answer you get from an AI is only as good as the code you give it. Most of the time you either:

- paste a few files by hand and miss the one that matters, or
- paste the whole repository, so your question is buried in unrelated code, hits context limits, and costs more.

CodePiler sits in between. You see the whole project with a token count on every file, tick only what's relevant, add your question, and copy a single, structured prompt.

---

## Use it from the terminal or from code

Prefer the command line, or can't use a website for work code? The [`codepiler` npm package](https://www.npmjs.com/package/codepiler) builds the same prompts as the app, from a folder, a zip or a public GitHub repo. It needs Node 22 or later and no install:

```bash
npx codepiler src -t code-review > prompt.md
```

[![Listing a project's files with their tokens in a terminal, then writing a prompt to a file with one command](.github/media/terminal.gif)](https://codepiler.in/docs/cli)

| To                                           | Run                                                            |
| -------------------------------------------- | -------------------------------------------------------------- |
| Copy the whole project as a prompt           | `npx codepiler . --copy`                                       |
| See each file's tokens, and whether they fit | `npx codepiler ls src --model opus`                            |
| Ask about a file and the files it imports    | `npx codepiler src/api.ts --deps -t "Why does this fail?"`     |
| Review only the files you changed            | `git diff --name-only \| npx codepiler --stdin -t code-review` |
| Fail a CI job on a secret or a large prompt  | `npx codepiler src --budget 200k --strict -o prompt.txt`       |

- **Private**: it reads only what you point it at and sends nothing anywhere, with no telemetry and no update checks. It uses the network only to read a GitHub link you pass
- **Safe by default**: it follows your `.gitignore`, skips dependencies, build output, binaries and secret files, and warns when a key is left in the code
- **Made for scripts**: the prompt goes to stdout and everything else to stderr, `--json` prints the result as JSON, and `--strict` exits with code 2 when a check fails
- **The same presets and formats**: all the system prompts and tasks below, as text, Markdown, XML or JSON

From your own code, `npm i codepiler` and:

```ts
import { pile } from "codepiler";

const { prompt, tokens } = await pile({ paths: ["src"], task: "Find the race condition." });
```

See the [package README](packages/codepiler/README.md) for every option, or the [CLI docs](https://codepiler.in/docs/cli).

---

## Features

### Choosing files

[![Sorting a project's files by tokens, showing only the biggest ones and dropping them from the prompt in one click](.github/media/trim.gif)](https://codepiler.in/app)

[![Right-clicking a file and adding the files it imports to the prompt](.github/media/imports.gif)](https://codepiler.in/app)

- **Tree view**: browse folders, tick files or whole folders, expand or collapse everything at once
- **By size view**: a flat list sorted by tokens (largest first) with a bar per file, sortable by name, size or tokens. The fastest way to find and drop the files that bloat a prompt
- **Token counts everywhere**: on every file and folder, before you select anything
- **Open without selecting**: click a name to open the file in an editor tab; tick the box to include it
- **Imports and the files that use them**: right-click a file to add the project files it imports (1 or 2 levels deep) or the files that import it, with Undo. The status bar lists both for the open file. Reads JavaScript, TypeScript (with `tsconfig` path aliases), Vue, Svelte, CSS, HTML, Python, Go, Rust, C/C++, PHP and Ruby in a Web Worker
- **Selected files bar**: a collapsible bar at the bottom showing your selection and its total tokens

### Workspace

- **Two resizable panels** — files on the left, editor on the right. Sizes are remembered, double-click the divider to reset, and `Ctrl/⌘+B` collapses the file panel to a slim bar
- **Question next to Copy** — type your question under the prompt preview and copy with the button beside it or `Ctrl/⌘+Enter`
- **Editor tabs** — a Prompt tab plus one tab per open file, with syntax highlighting per language (also inside the combined prompt), drag to reorder, temporary tabs like VS Code, and `Ctrl/⌘+P` to go to any file
- **Edit in the browser** — changes go straight into the prompt and its token count, with an edited dot and Revert; nothing is written to disk
- **Phone layout** — Files and Editor tabs at the bottom, with a full-width Copy button
- **Import progress** — "Reading 120 of 840 files…", "Downloading…", "Counting tokens…" with a progress bar
- **Keyboard shortcuts** — `Ctrl/⌘+Enter` copy, `Ctrl/⌘+B` file panel, `Ctrl/⌘+P` go to file, `Alt+W` close tab, `Alt+PgUp/PgDn` switch tabs, `Alt+Z` word wrap, `/` search, `?` list of shortcuts
- **Light, dark or system theme**, with the editor matching the site's colors

### Search and filters

- **Search** by file or folder name
- **Type chips**: show only `.ts`, `.py`, `.md`… with a file count on each chip
- **Token range** (By size view): type a min and/or max to show only files in that range
- **Select shown / Deselect shown**: act on exactly the files you can see, e.g. "all `.ts` files" or "everything over 5,000 tokens"
- **Automatic exclusions**: `node_modules`, `.git`, `dist`, `build` and similar folders, binaries, lockfiles, files over 200 KB, and anything matched by a `.gitignore` (root or nested)
- **Secrets stay out**: `.env` files (except templates like `.env.example`), private keys and certificates, `.npmrc`, `.netrc` and `credentials.json` are never imported

### Prompt Wrapper

[![Picking a JavaScript / TypeScript system prompt and the Find and fix bugs task, which wrap the code in the prompt](.github/media/presets.gif)](https://codepiler.in/app)

- **System prompt presets** — 12 expert language-specific system prompts, each hundreds of words long:
    - JavaScript / TypeScript
    - Python
    - Java / Spring
    - Go
    - Rust
    - C++
    - PHP / Laravel
    - Ruby / Rails
    - Swift / iOS
    - Kotlin / Android
    - React / Next.js
    - General / Polyglot
- **Task presets** — 19 detailed task templates covering common AI-assisted development workflows:
    - Modularize the codebase
    - Apply OOP principles
    - Write unit tests
    - Performance audit
    - Security review
    - Refactor for readability
    - Add TypeScript types
    - Document the code
    - Create an architecture diagram (as one interactive HTML page)
    - Find and fix bugs
    - Convert to functional style
    - Optimize for scalability
    - Add logging & observability
    - Accessibility audit
    - Dependency audit
    - Eliminate dead code
    - Generate API documentation
    - Internationalization (i18n) audit
    - Code review
- Use presets as a starting point and edit freely — the textarea is fully customizable
- The selected preset name is shown in the dropdown so you always know what is active

### Token Budget

- **18 model presets** with current context window sizes (checked November 2026):
    - **Anthropic** — Claude Fable 5.2, Opus 5.5, Sonnet 5.5, Haiku 5.5 (all 1M)
    - **OpenAI** — GPT-6.2 Astra, GPT-6.2 Sol, GPT-6.1 Terra, GPT-6 Luna (all 1.05M)
    - **Google** — Gemini 4 Neon, Hydrogen, Carbon, Argon (all 1M)
    - **Open weights** — DeepSeek V4 Pro (1M), DeepSeek V4.1 Flash (1M), GLM 5.3 (1M), Llama 4 Scout (10M), Llama 4 Maverick (1M), Qwen 3.5 (262K)
- **Live color-coded progress bar** — green below 70%, amber at 70–90%, red above 90%
- Token count covers the full export: selected code + system prompt + task

### Export and Sessions

- **4 export formats** — Text (optimized for direct prompting), JSON (structured tooling), XML, Markdown
- **Copy to clipboard**, confirmed with the token count and links to open ChatGPT, Claude or Gemini, or **download** in any of the four formats with a timestamped filename
- **Project tree** — optionally add an outline of every imported file so the AI sees the project's layout
- **Saved sessions** — save the project, your selection and your instructions to IndexedDB and restore them in one click later. No re-uploading, no re-filtering
- **Remembered settings** — your question, system prompt, format and model budget survive a reload

### Privacy and Performance

[![Opening a project with secrets in it: .env and key files are skipped, and an access key left in the code is flagged](.github/media/secrets.gif)](https://codepiler.in/app)

- **100% local-first** — repository files are processed entirely in your browser using standard file input and drag-and-drop APIs. No files are sent to any server
- **No account required** — open the app and start working immediately
- **GitHub import** — type, paste or drop a public repository link; files are downloaded by your browser straight from GitHub
- **Fast tokenization**: uses `gpt-tokenizer` (o200k_base) in a Web Worker, so large projects don't freeze the page. Other model families tokenize differently, so treat counts as a close estimate

---

## Use Cases

| Use case           | How CodePiler helps                                                                                                      |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| **AI code review** | Select changed files, apply a language system prompt + Code review task, export one focused prompt                       |
| **Security audit** | Select auth routes, middleware, and input handlers; apply Security review task with language-specific prompt             |
| **Debugging**      | Isolate the failing module and its dependencies; apply Find and fix bugs task preset                                     |
| **Refactoring**    | Pick the feature folder; apply Modularize, OOP, or Refactor for readability task with matching language preset           |
| **Writing tests**  | Select the module under test; apply Write unit tests task for table-driven tests, mocks, and edge cases                  |
| **Onboarding**     | Select the source folders; apply the Create an architecture diagram task to get an interactive HTML page of the codebase |
| **Cost reduction** | Send the 20 files that matter instead of the whole repo; see the token total before you paste                            |
| **AI agent prep**  | Pre-package structured context so agents like Cursor skip repeated `read_file` calls and start useful immediately        |
| **RAG pipeline**   | Export structured JSON or XML snapshots of selected repository slices for embedding and semantic search                  |
| **Documentation**  | Select a feature slice; apply the Document the code task to generate structured documentation drafts                     |

---

## Getting Started

### Use the hosted version

Visit **[codepiler.in/app](https://codepiler.in/app)** — no installation required. No repo handy? Click **Try a sample project**.

### Use it in the terminal

```bash
npx codepiler --help         # no install
npm i -g codepiler           # or keep the codepiler command
```

### Run the app locally

```bash
git clone https://github.com/noobcodervp/codepiler.git
cd codepiler
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Build for production

```bash
npm run build
npm start
```

---

## Tech Stack

| Layer            | Technology                                       |
| ---------------- | ------------------------------------------------ |
| Framework        | Next.js 16 (App Router, Turbopack)               |
| Language         | TypeScript (strict)                              |
| Styling          | Tailwind CSS 4 with CSS variable design tokens   |
| UI primitives    | Radix UI (Select, DropdownMenu, Tooltip, Dialog) |
| State management | Zustand                                          |
| Animations       | Framer Motion                                    |
| Code editor      | Monaco Editor (file tabs and prompt view)        |
| Split layout     | react-resizable-panels                           |
| Tokenization     | gpt-tokenizer (o200k_base)                       |
| ZIP extraction   | JSZip                                            |
| Persistence      | IndexedDB (sessions), localStorage (settings)    |

---

## Project Structure

```
src/
├── app/                    # Next.js App Router pages and layout
│   ├── layout.tsx          # Root layout with metadata and JSON-LD
│   ├── page.tsx            # Landing page
│   ├── app/page.tsx        # Main application
│   └── docs/               # Documentation pages, written in content/docs/*.mdx
├── components/
│   ├── layout/             # Header, Footer, ThemeToggle
│   ├── marketing/          # Landing page sections
│   ├── repo/               # File tree, By size list, import, sessions
│   ├── ui/                 # Radix UI primitives (Select, DropdownMenu, Tooltip, Dialog)
│   └── viewer/             # Prompt viewer, tabs, header, chips, prompt editor
├── lib/                    # Utilities, formatters, docs loader, token utils
├── store/                  # Zustand stores (repo, selection, prompt, editor, sessions…)
└── types/                  # Shared TypeScript types

packages/codepiler/         # The npm package: the CLI and the library, built on src/lib
```

---

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup, architecture and the pull request process.

- Found a bug or have an idea? [Open an issue](https://github.com/noobcodervp/codepiler/issues/new/choose).
- For anything bigger than a small fix, open an issue first so we can agree on the approach.
- Security problem? Please report it privately, see [SECURITY.md](SECURITY.md).

---

## License

MIT — see [LICENSE](LICENSE) for details.

---

_CodePiler is built for developers who want sharper answers from AI by giving it the right code._
