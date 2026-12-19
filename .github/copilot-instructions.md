# Copilot instructions for CodePiler

CodePiler is a Next.js (App Router) + TypeScript app that turns selected files of a project into one prompt for an AI model. Everything runs in the browser: there is no backend, and imported code must never be sent anywhere.

## Code layout

- `src/lib/` — logic with no React (readers, filters, tree, token counting, prompt formatters, search, persistence). Business logic goes here, not in components.
- `src/store/` — Zustand stores; subscribe to the smallest slice needed.
- `src/components/` — presentation: `repo/`, `viewer/`, `layout/`, `ui/` (Radix primitives).
- Tests sit next to the code as `*.test.ts(x)` and run with Vitest.

## Conventions

- Prettier: double quotes, 4-space indent, 100-char lines, no trailing commas. Import with the `@/` alias.
- TypeScript strict; no `any`. Functional components only.
- Tailwind for styling; reuse `components/ui/` before adding a dependency.
- Comments explain _why_, never _what_.
- Slow work (token counting, search) belongs in Web Workers.
- State kept in localStorage or IndexedDB must still load after its shape changes.
- Keep keyboard access and ARIA labels working.
- Keep changes minimal and focused; don't refactor unrelated code.

Before finishing: `npm run check-format`, `npm run lint`, `npm run typecheck`, `npm run test:coverage`, `npm run build`.

See [CONTRIBUTING.md](../CONTRIBUTING.md) for the architecture, data flow and stores.
