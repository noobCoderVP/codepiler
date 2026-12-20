# Clip 6: Terminal

**Point:** the npm package builds the same prompts from the command line.
**README:** Use it from the terminal or from code. **GIF:** `.github/media/terminal.gif`, about 13 s.
**Also in:** the package's README, under Quick start. npm needs the full URL there, which points at
`master`.
**Project:** the app's sample project, written to `.clips/fixtures/sample-todo-api/`.
**Files:** [lib/terminal.mjs](../lib/terminal.mjs)

Nothing is recorded: the film draws a terminal and types the commands into it. The output is
real. `film.mjs terminal` runs the package and puts what it printed in the film.

## Steps

| Command                                                                      | Caption                                  |
| ---------------------------------------------------------------------------- | ---------------------------------------- |
| `npx codepiler ls src`                                                       | In the terminal: **every file's tokens** |
| `npx codepiler src -t "Why does toggling a missing todo crash?" > prompt.md` | One command **builds the prompt**        |
| `head -n 14 prompt.md`                                                       | The same prompt **as the app**           |

It runs the package from this repository, not the published one, so `npx codepiler` stands for
`node packages/codepiler/bin/codepiler.js`.

## Rebuild

1. `npm run build:package`
2. Follow "Rebuild a clip" in the [guide](README.md) from step 3, with `terminal` as the name. It
   needs no server and no recording.
