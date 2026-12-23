# Clip 7: YouTube film, "Your AI agent is lost"

**Point:** an AI agent reads far more than it needs to find your code. CodePiler lets you hand it the
right code at once.
**For:** developers who use AI agents every day and have never heard of CodePiler.
**Where:** YouTube, not the README. 1920×1080, 30 fps, 103.2 s, dark.
**Project shown:** CodePiler's own source, without tests, frozen at one commit.
**Files:** [youtube.mjs](../youtube.mjs) and [youtube-map.mjs](../youtube-map.mjs) (the recordings),
[films/youtube/](../films/youtube/) (the film)

The first cut was light, explained features before the problem, and had slow music and six separate
voice lines. The owner found it flat, so this one starts with the problem and tells one story.

## Script

Scenes start on the music's bars (2.4 s each).

| Time      | Picture                                                                                                                                                      | Voice                                                                                                                                                         |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00–0:03 | The hook, in type                                                                                                                                            | "Your AI agent isn't slow. It's lost."                                                                                                                        |
| 0:03–0:08 | One question; an agent's real log, and the files it opens piling up                                                                                          | "Ask it one question, and it starts digging. Search. Open a file. Open another."                                                                              |
| 0:08–0:14 | A bar for each step, taller every time; the total climbs                                                                                                     | "And every step, it re-reads everything so far. Eighty thousand tokens. For one question."                                                                    |
| 0:14–0:19 | All 169 files; the five it read light up. Everything falls to one point                                                                                      | "And you never chose what it read."                                                                                                                           |
| 0:19–0:24 | **The music lifts.** The logo                                                                                                                                | "So stop making it search. This is CodePiler."                                                                                                                |
| 0:24–0:34 | App: By size, then drop the heaviest file                                                                                                                    | "Sort your project by size, and look at this. One file is fifteen percent of everything. One click... gone."                                                  |
| 0:34–0:43 | App: tick one file, add its imports and the files that use it                                                                                                | "Now pick the file your question is about. Add what it imports, and what uses it. Five files, instead of a hundred and sixty nine."                           |
| 0:43–0:53 | App: the same question, Copy. Then both ways drawn to one scale                                                                                              | "Type your question, copy, and paste it into any AI. We tested it. Same answer... with six times fewer tokens."                                               |
| 0:53–0:58 | App: Task presets, **Create an architecture diagram**, Copy                                                                                                  | "Now, ask for something bigger. An architecture diagram."                                                                                                     |
| 0:58–1:05 | **The music goes quiet.** Who does what: 169 files → 1 file, made by CodePiler → your AI → the diagram, drawn by your AI                                     | "CodePiler merges your whole codebase into one file. Your AI reads that file, and draws the diagram."                                                         |
| 1:05–1:17 | One dot for every 10,000 tokens: 352 against 32. They close to a line                                                                                        | "On its own, the AI agent read three and a half million tokens. With CodePiler's file? Just over three hundred thousand. Almost eleven times fewer."          |
| 1:17–1:31 | **The music returns.** The diagram opens: click a part, follow a flow, what to read first                                                                    | "Your whole codebase, on one page. Click a part, and see what it touches. Follow a flow, step by step. And know what to read first."                          |
| 1:31–1:43 | Free, open source, runs in your browser, never uploads your code. Then the end card: `codepiler.in` and `npx codepiler`, with space for YouTube's end screen | "It's free, and open source. It runs in your browser, so it never uploads your code. Try it, at codepiler dot in. Or from your terminal, with npx codepiler." |

CodePiler doesn't draw the diagram; the viewer's own AI does. Both sides of each comparison are the same
AI, so the labels say "AI agent on its own" and "The same AI with CodePiler".

## What was measured

Both sides used Claude Opus 5.5 in Claude Code on this project (169 files), on 2026-12-23. The agent had
only the tools to search and read files; CodePiler's side had a prompt and no tools. "Tokens read" is
all input over all steps, with the tool's own instructions and cached tokens, which usually cost less.

**One question, three runs each:** "Importing a project from a GitHub link fails. What can make it fail,
and what does the user see in each case?" Answers were scored against ten points written beforehand.

|                                          | Tokens read            | Time    | Score      |
| ---------------------------------------- | ---------------------- | ------- | ---------- |
| Agent: 5 files opened, 6 steps           | 80,215, 81,587, 84,077 | 44–46 s | 10, 10, 10 |
| CodePiler: the file and its imports (4)  | 9,988 each             | 43–52 s | 8, 8, 8    |
| The same, plus the file that uses it (5) | 13,063 each            | 49–59 s | 10, 10, 10 |

The four-file prompt missed what `repo-loader.ts` does, and said it couldn't see it. The film therefore
shows five files and that row's numbers. The third row was added after seeing the second.

**The architecture diagram, one run each** (the task was then called "Map the architecture"; only its name and
the prompt's first words have changed since):

|           | Tokens read | Files opened | Time     |
| --------- | ----------- | ------------ | -------- |
| Agent     | 3,520,113   | 112          | 10.5 min |
| CodePiler | 322,357     | 0            | 10.1 min |

So the film says **fewer tokens**, never "faster" or "better answers". It never says that the agent missed
a file, because it didn't.

The numbers are in [measured.mjs](../films/youtube/measured.mjs). Change them only after new runs.

## Look

| Part   | Value                                                                                                                                                             |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ground | `#0b0f19`; panels `#111827`; lines `#334155`: the app's dark theme                                                                                                |
| Text   | Sora 800, `#f1f5f9`; small text `#a0aec0`; code in JetBrains Mono                                                                                                 |
| Accent | `#3b82f6` for CodePiler and everything solved. Amber `#fbbf24` for what an agent costs                                                                            |
| Light  | One soft blue light behind the logo. No other glow                                                                                                                |
| Camera | In the app it pushes in on the one thing being talked about, with an outline around it                                                                            |
| Motion | It shows something: digits roll, earlier bars light up as they are re-read, files fall into the logo, Copy floods into the comparison. Titles land and stay still |
| Pace   | A new thing every 2 to 3 s in the first act; the app and the diagram stay long enough to be read                                                                  |

Kept from before: text never covers the app or the map, no other company's product is shown, and
every number is real.

## Sound

- **Music:** "Sky Fish" by HoliznaCC0 (CC0), 100 BPM. It lifts at 19.2 s and goes quiet at 57.6 s, and
  returns at 76.8 s with the diagram. The voice waits a moment after both lifts, so they are heard.
- **Voice:** Kokoro, `am_fenrir`, made on this computer by [voice.py](../films/youtube/voice.py). The owner
  chose the voice and the music from samples.
- **Effects:** a click for each real click, a blip for each agent call, a pop for each bar.
- **Mix:** −14 LUFS ±1, true peak at or below −1 dBTP.

## Quality list

- [ ] With no sound, a stranger can say what is wrong after 19 s
- [ ] Every number comes from a recording or a measured run
- [ ] The question in the app is the one that was tested
- [ ] No text covers the app or the map; no other company's product is shown (some are named in the project's own code)
- [ ] The music lifts on the logo and returns on the diagram
- [ ] Readable at 360 px wide

## Before it is published

1. The site is deployed with the "Create an architecture diagram" task; the prompt link in the description opens.
2. YouTube's question about AI-made content is answered for the voice.

## Rebuild it

1. Record in dark, as the [guide](README.md) says: `THEME=dark npm run clips youtube youtube-map`. The map
   needs the model's answer saved as `.clips/youtube/architecture.html`.
2. Make the voice with `voice.py` in `.clips/youtube/voice2/`, and level each line to −16 LUFS as
   `v1.norm.wav` to `v16.norm.wav`. If a line's length changes, change it in `build.mjs`.
3. Put a still of the map (`map-still-dark.png`) and the Sora font from Google Fonts (`sora.woff2`) in
   `.clips/youtube/`, and the project's files in `.clips/fixtures/src-tree/`.
4. `node scripts/clips/films/youtube/build.mjs <music file> <sound effects folder>` writes the film to
   `.clips/films/youtube/`. Check and render it there with HyperFrames.

## The diagram's prompt

- **Run 1 failed, and the preset was changed.** The model said it had saved a file, though it had no way to,
  and gave no page. The preset now asks for the whole page in the answer, and for about 15 arrows.
- **Run 2 is the page in the film, unedited.** No errors, no network requests, and every path it names
  exists, apart from one made-up example. The labels at the diagram's right edge are cut off.
