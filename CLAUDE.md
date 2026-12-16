# CLAUDE.md

Guidance for AI coding agents working in this repository. Humans: see [CONTRIBUTING.md](CONTRIBUTING.md), which has the full architecture, data flow and store reference.

## The project

CodePiler is a Next.js (App Router) + TypeScript app that turns selected files of a project into one prompt for an AI model. **Everything runs in the browser**: there is no backend, and imported code must never be sent anywhere. The main tool is at `/app`; `docs/`, `guides/` and `prompts/` are content pages.

## Commands

```bash
npm run dev           # dev server
npm run check-format  # Prettier
npm run lint          # ESLint
npm run typecheck     # tsc --noEmit
npm test              # Vitest
npm run test:coverage # Vitest with coverage minimums, as CI runs it
npm run build         # production build
npm run build:package # build the npm package
```

CI runs all of these on every pull request. Run the ones your change touches before calling it done.

## Where things go

- `src/lib/` — logic with no React: readers, filters, tree, token counting, prompt formatters, search, persistence. Put business logic here, not in components.
- `src/store/` — Zustand stores. Subscribe to the smallest slice you need.
- `packages/codepiler/` — the `codepiler` npm package (CLI and library). Only wiring and Node code; logic still goes in `src/lib`, which the package bundles.
- `src/components/` — presentation: `repo/` (import, tree, filters), `viewer/` (editors, prompt, tabs), `layout/`, `ui/` (Radix primitives).
- Tests sit next to the code as `*.test.ts(x)`. Changes in `lib/` or `store/` come with tests.
- Slow work (token counting, search) runs in Web Workers; keep the main thread responsive for large projects.

## Conventions

- Prettier: double quotes, 4-space indent, 100-char lines, no trailing commas. Import with the `@/` alias.
- TypeScript strict; no `any`.
- Comments explain _why_, never _what_. Doc comments describe behavior in plain words.
- Styling with Tailwind; reuse the primitives in `components/ui/` before adding a dependency.
- State kept between visits (localStorage, IndexedDB) must still load after a change to its shape.
- Anything `packages/codepiler` exports is public API: changing it needs a version bump and a CHANGELOG entry.
- Keep keyboard access and ARIA labels working; the app is used keyboard-first.

## How to work

- **Think first.** State assumptions; if a request has more than one reading, ask instead of picking silently.
- **Keep it simple.** The minimum code that solves the problem: no speculative features, options or abstractions.
- **Stay surgical.** Touch only what the task needs; match the surrounding style; don't refactor or reformat unrelated code. Remove only what your own change made unused.
- **Verify.** Turn the task into a check (a test, a build, a run of the app) and make it pass before finishing.
