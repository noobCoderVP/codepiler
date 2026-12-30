# Contributing to Codepiler

Thank you for your interest in contributing. This document covers everything you need to go from zero to opening a pull request.

---

## Table of Contents

- [Getting Started](#getting-started)
- [Privacy](#privacy)
- [Project Architecture](#project-architecture)
- [Data Flow](#data-flow)
- [State Management](#state-management)
- [Code Style](#code-style)
- [Commit Guidelines](#commit-guidelines)
- [Pull Request Process](#pull-request-process)
- [Issue Reporting](#issue-reporting)
- [Adding a New Output Format](#adding-a-new-output-format)
- [Writing Documentation](#writing-documentation)
- [The npm Package](#the-npm-package)
- [Code of Conduct](#code-of-conduct)

---

## Getting Started

**Prerequisites:** Node.js 22.12+ (CI uses the version in `.nvmrc`), npm

```bash
# Fork the repo on GitHub, then clone your fork
git clone https://github.com/<your-username>/codepiler.git
cd codepiler

# Install dependencies (this also sets up Git hooks via Husky)
npm install

# Start the dev server (Turbopack)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The app runs entirely client-side — there is no backend to start.

**Line endings:** the repository uses LF. If `npm run check-format` reports files you didn't change, your editor probably saved them with Windows (CRLF) line endings: set it to LF, and run `npm run format` to fix them.

### Available Scripts

| Script                  | Description                                  |
| ----------------------- | -------------------------------------------- |
| `npm run dev`           | Dev server with Turbopack hot reload         |
| `npm run build`         | Production build                             |
| `npm start`             | Serve the production build locally           |
| `npm run lint`          | Run ESLint                                   |
| `npm run typecheck`     | Type-check with TypeScript                   |
| `npm test`              | Run the unit tests (Vitest)                  |
| `npm run test:coverage` | Run the tests and report coverage            |
| `npm run format`        | Auto-format with Prettier                    |
| `npm run check-format`  | Check formatting without writing changes     |
| `npm run build:package` | Build the npm package (`packages/codepiler`) |
| `npm run test:package`  | Run only the npm package's tests             |

---

## Privacy

CodePiler's promise is that imported code never leaves the browser. Pull requests must keep it:

- **No new network destinations.** The Content-Security-Policy in `next.config.ts` lists the only sites the page can connect to. `next.config.test.ts` fails if that list changes. If your change needs a new one, open an issue first and explain why.
- **No analytics, tracking or third-party scripts**, and nothing that sends file names, contents or usage data anywhere.
- **Imported content is untrusted.** File names and contents can come from anyone's repository: never insert them as HTML. The Markdown preview shows files in a sandboxed frame without scripts, and a test checks that it stays that way.

---

## Project Architecture

Codepiler follows a feature-based structure inside `src/`:

```text
src/
├── app/                      # Next.js App Router — pages & layouts
│   ├── page.tsx              # Marketing landing page
│   ├── app/page.tsx          # Main tool at /app
│   ├── docs/, guides/,       # Content pages: docs from content/docs/*.mdx (see Writing
│   │   prompts/              #   Documentation), guides and prompts from lib/guides-content.ts
│   │                         #   and lib/prompt-presets.ts
│   ├── layout.tsx            # Root layout with metadata & providers
│   ├── sitemap.ts, robots.ts # SEO routes
│   └── not-found.tsx         # 404 page
│
├── components/
│   ├── layout/               # App shell: headers, Footer, MainLayout, MobileWorkspace
│   ├── repo/                 # Import (upload, GitHub, progress), tree and By size views,
│   │                         #   search, filters, saved sessions, export menu
│   ├── viewer/               # Editor area
│   │   ├── OneFileViewer.tsx #   Builds the prompt from the selection and shows it
│   │   ├── ViewerEditor.tsx  #   The combined prompt in Monaco (read-only)
│   │   ├── ViewerTabs.tsx    #   Output format and project-tree toggle
│   │   ├── PromptEditor.tsx  #   System prompt presets
│   │   ├── Composer.tsx      #   Question box, Copy and Download
│   │   ├── EditorGroup.tsx   #   Editor groups and tabs (split view)
│   │   ├── FileEditor.tsx    #   An open file, editable
│   │   ├── DiffView.tsx      #   Compare a file with its original or another file
│   │   └── commands.ts       #   Command palette entries
│   ├── app/                  # Onboarding tour, keyboard shortcuts dialog
│   ├── content/, docs/,      # Pieces of the content pages and landing page
│   │   marketing/
│   └── ui/                   # Radix UI primitives
│
├── store/                    # Zustand global state (see State Management)
├── lib/                      # Logic with no React: readers, filters, tree, tokens,
│                             #   formatters, search, persistence
└── types/                    # Shared TypeScript types
```

### Key Principles

- **Components are presentation-focused.** They read from stores and dispatch actions; business logic does not live in them.
- **Business logic lives in `lib/`.** Reading, filtering, tree building, token counting and prompt formatting are plain TypeScript functions with no React dependency, so they are easy to test in isolation. Tests sit next to the code as `*.test.ts`.
- **Global state lives in Zustand stores.** Components subscribe to only the slice they need.
- **Everything runs in the browser.** Imported files never leave it; slow work (token counting, search) runs in Web Workers.

---

## Data Flow

Understanding how data moves through the app is essential before making changes:

```text
User imports a ZIP, folder, dropped files or a GitHub repo
        │
        ▼
  lib/repo-loader.ts  (runs the import, reports progress, can be cancelled)
    ├─ lib/read-zip.ts, read-files.ts, read-drop.ts,
    │  read-directory-handle.ts, read-github.ts
    │  (extract files into RepoFile[] — { path, content, size })
    ├─ lib/pre-filter.ts      (drop binaries, files > 200 KB, generated dirs, secret files)
    ├─ lib/gitignore-filter.ts (apply root and nested .gitignore rules)
    └─ lib/token-count.ts     (count tokens in a worker while files are read)
        │
        ▼
  applyRepo()
    ├─ repo-store       ← files, token counts, tree (lib/build-tree.ts)
    ├─ selection-store  ← initial selection (lib/initial-selection.ts)
    └─ editor-store     ← reset tabs and edits
        │
        ▼
  RepoTree / FileListView render the project
  User ticks files → selection-store updates
        │
        ▼
  OneFileViewer: lib/viewer-formatters.ts
    buildDocument(format, files)  → text | json | xml | markdown
    assemblePrompt(document, system prompt, question)
        │
        ▼
  ViewerEditor (Monaco) shows the prompt
  Composer copies or downloads it
```

The workspace (files, edits, selection, tabs) is saved to IndexedDB by `store/workspace-persist.ts`, so a reload brings it back.

---

## State Management

All stores are in `src/store/`. Read the one you are changing before touching state:

| Store                  | Holds                                                                    |
| ---------------------- | ------------------------------------------------------------------------ |
| `repo-store.ts`        | Loaded files, their token counts and the tree; import progress           |
| `selection-store.ts`   | Selected file paths and line ranges included in the prompt               |
| `prompt-store.ts`      | How the prompt is built: format, system prompt, task, project tree flag  |
| `editor-store.ts`      | Editor groups, open tabs, the active file, original text of edited files |
| `file-actions.ts`      | Adding, renaming and deleting files, keeping the other stores in step    |
| `viewer-store.ts`      | Active path and what the status bar shows (cursor, language…)            |
| `ui-store.ts`          | Workspace UI settings kept between visits (word wrap, minimap…)          |
| `sessions-store.ts`    | Saved sessions in IndexedDB                                              |
| `workspace-persist.ts` | Saving and restoring the open workspace in IndexedDB                     |
| `toast-store.ts`       | Short notifications                                                      |

Stores marked as kept between visits use `localStorage` or IndexedDB: if you change the shape of what they store, make sure old saved data still loads. `prompt-store.ts` and `ui-store.ts` check every saved value when it loads (see `lib/saved-fields.ts`). To rename a field or change its type, raise the store's `version` and convert the old shape in `migrate`: zustand discards saved data whose version it can't migrate.

---

## Code Style

We enforce formatting and linting automatically via Git hooks (Husky + lint-staged). Your code will be checked on every commit.

To run checks manually:

```bash
npm run lint          # ESLint
npm run check-format  # Prettier (check only)
npm run format        # Prettier (auto-fix)
```

### Key rules

- **Prettier**: double quotes, 4-space indentation, 100-char print width, trailing commas off
- **ESLint**: `no-console` warns, unused vars warn, Next.js core-web-vitals rules enabled
- **TypeScript**: strict mode on — avoid `any`, use proper return types on non-trivial functions
- **No comments explaining _what_ code does** — name things clearly instead. Only comment _why_ when it's non-obvious (a workaround, a hidden constraint, a subtle invariant)

---

## Commit Guidelines

We follow [Conventional Commits](https://www.conventionalcommits.org).

```text
feat: add XML export format
fix: correct token count for multi-byte characters
docs: add architecture diagram to CONTRIBUTING
refactor: split viewer-formatters into separate files
chore: upgrade jszip to 3.10.1
style: run prettier on lib/
test: add unit tests for build-tree
```

**Scope** (optional) can be the component or module affected:

```text
feat(viewer): add line-number toggle to Monaco editor
fix(gitignore): handle nested .gitignore files
```

Commits that bundle unrelated changes will be asked to split on review.

---

## Pull Request Process

1. **Fork** the repository and create a branch off `master`:

    ```bash
    git checkout -b feat/my-feature
    ```

2. **Make your changes.** Keep commits focused and conventional.

3. **Run checks before pushing:**

    ```bash
    npm run check-format
    npm run lint
    npm run typecheck
    npm test
    npm run build
    ```

    CI runs the same checks on every pull request, and they must pass before it can be merged. Vercel deploys only `master`; name a branch of this repository `preview/…` if you want a preview of it.

4. **Open a Pull Request** against `master`. Your PR description should include:
    - What the change does and why
    - Screenshots or a short screen recording for any UI changes
    - Any trade-offs or open questions

5. A maintainer will review the PR. Address feedback in new commits (do not force-push after review starts).

### Good first contributions

- Fixing a bug described in an open issue
- Adding a language icon for a missing file extension in `lib/file-icons.ts`
- Improving accessibility (ARIA labels, keyboard navigation)
- Writing unit tests for functions in `lib/`
- Improving documentation

---

## Issue Reporting

When opening a bug report, include:

- **Description** — what went wrong
- **Steps to reproduce** — exact steps from a fresh page load
- **Expected behavior** — what should have happened
- **Actual behavior** — what actually happened
- **Environment** — browser name + version, OS
- **Screenshot or console output** if relevant

For feature requests, describe the use case clearly — what problem you're trying to solve and why the current tool doesn't cover it.

---

## Adding a New Output Format

The output format pipeline is designed to be extended. TypeScript will point at most of these places once the type changes, because they are typed `Record<ViewerFormat, …>`:

1. **Add the format type** in `src/lib/viewer-formatters.ts`:

    ```typescript
    export type ViewerFormat = "text" | "json" | "xml" | "markdown" | "your-format";
    ```

2. **Write the builder** in the same file, and call it from the `switch` in `buildDocument`:

    ```typescript
    export function buildYourFormat(
        files: RepoFile[],
        options: BuilderOptions = {}
    ): ViewerDocument {
        // return the content, and the line where each file starts in `lineMap`
    }
    ```

3. **Add the file extension** to `FORMAT_EXTENSIONS` in the same file, so downloads use it.

4. **Highlighting and links:** add an entry to `PROMPT_LANGUAGES` in `src/lib/prompt-languages.ts` and to `CODE_OFFSET` in `src/lib/prompt-links.ts` (how many lines sit between a file's entry and its code).

5. **Make it selectable:** add it to the tabs in `src/components/viewer/ViewerTabs.tsx`, to `DOWNLOAD_FORMATS` in `Composer.tsx` and to `FORMATS` in `commands.ts`.

6. **Test it** in `src/lib/viewer-formatters.test.ts`.

---

## Writing Documentation

The pages at [codepiler.in/docs](https://codepiler.in/docs) are MDX files in `content/docs/`: Markdown, plus a few components. Each file is one page, served at `/docs/<file name>`; `index.mdx` is `/docs` itself. Every page ends with an "Edit this page on GitHub" link to its file.

Each file starts with frontmatter:

```mdx
---
title: "Importing a project"
description: "One or two sentences, shown under the title and in search results."
order: 2
---

## A section

Text with [links to other pages](/docs/viewer), `inline code` and lists.
```

- **`order`** places the page in the sidebar, smallest first.
- **Headings** get an id from their text, so `## Saved sessions` can be linked as `/docs/viewer#saved-sessions`. Renaming a heading changes its link.
- **Code blocks** take a language, such as ` ```bash `.
- **Images** go in `public/docs/` and are written `![What it shows](/docs/screenshot.png)`. Always describe the image in the brackets.
- **Examples and FAQ** use components; see `content/docs/examples.mdx`:

    ```mdx
    <Faq>

    <FaqItem question="Does it work offline?">

    The answer, in Markdown.

    </FaqItem>

    </Faq>
    ```

    `<Examples>` holds `<Example title="…" href="/guides/…" linkLabel="…">` cards the same way. Leave a blank line inside each tag, or the text in it is not read as Markdown.

- **`{`, `}` and `<` in text** start code in MDX: write them inside `inline code`, or escape them as `\{`, `\}` and `\<`.

`npm run dev` shows changes as you save. `npm test` compiles every page, so a broken page fails CI with its file name. The components are in `src/components/docs/mdx-components.tsx`; the loader is `src/lib/docs.ts`.

---

## The npm Package

`packages/codepiler/` is the `codepiler` npm package: a CLI and a library that build the app's prompts outside the browser. The repository is an npm workspace, so `npm install` at the root sets it up too.

- **It bundles `src/lib`.** The package calls the app's own readers, filters, formatters, token counter and dependency index, so a change in `src/lib` can change the package. `parity.test.ts` fails if the package's prompt ever differs from the app's.
- **Only wiring and Node code lives in the package**: reading folders from disk, options, the CLI. Logic both need goes in `src/lib`, without React, stores or browser-only APIs.
- **`codepiler/core` must run in browsers too**, so `src/core.ts` and what it imports never touch `node:*` modules. The end-to-end test checks the built file.
- **What it exports is public API.** Anything exported from `src/index.ts` or `src/core.ts` is a promise to users: changing or removing it needs a version bump and a CHANGELOG entry.
- **Tests**: `npm test` runs them with the app's; `npm run test:package` runs only the package's. After `npm run build:package`, `node packages/codepiler/scripts/smoke.mjs` packs the tarball, installs it in an empty project and runs it, as CI does on Windows and Linux. The `macOS` workflow does the same on a Mac, every week and when started by hand.

### Releasing

1. Set `version` in `packages/codepiler/package.json` and rename `## Unreleased` in its `CHANGELOG.md` to `## X.Y.Z (YYYY-MM-DD)`. Merge that once CI is green, then run the `macOS` workflow from the Actions tab.
2. Tag the merge commit `codepiler-vX.Y.Z` and push the tag.
3. The `Release package` workflow checks the tag matches the version, runs every check and the smoke test, waits for approval in the `npm` environment, publishes with provenance (npm trusted publishing, no token) and creates the GitHub release from the CHANGELOG.

---

## Code of Conduct

- Be respectful and constructive in all discussions
- Assume good intent from other contributors
- Keep discussion focused on the code, not the person

We follow the [Contributor Covenant](https://www.contributor-covenant.org) v2.1: see [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) for the full text and how to report a problem.

---

## Questions

If you are unsure about anything — architecture, where to make a change, whether an idea is in scope — open a GitHub Discussion or a draft PR with your question. We would rather answer a question early than review something that went in the wrong direction.

Thank you for contributing to Codepiler.
