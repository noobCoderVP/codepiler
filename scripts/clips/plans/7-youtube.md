# Clip 7: YouTube film, "See your codebase on one page"

**Point:** choose the files, copy one prompt, and get back a map of the code you can click.
**For:** developers who already use AI for coding and have never heard of CodePiler.
**Where:** YouTube, not the README. 1920×1080, 30 fps, 83 s (2,490 frames).
**Sound:** music throughout, a voice at six moments, a few quiet clicks.
**Project shown:** CodePiler's own source, without tests, frozen at one commit.
**Files:** [youtube.mjs](../youtube.mjs) and [youtube-map.mjs](../youtube-map.mjs) (the recordings),
[films/youtube/](../films/youtube/) (the film)

## Decisions

- **The voice speaks six times, about 28 of the 83 seconds.** It carries the problem, the
  product, the number, the new task, the result and the link. On-screen text carries the rest,
  so the film also works muted.
- **No AI chat on screen.** The clips never show someone else's product, and a chat needs a
  login. The prompt sheet leaves the app and the finished page opens.
- **The map is real.** It is what a model returned for the preset, unedited. The film says that
  the waiting time is cut.
- **No claim that it is faster or gives better answers.** Neither has been measured. The film
  shows fewer files and fewer tokens, which the app counts itself.
- **Light theme**, as in the other films, so it looks like the product.

## Script

Times are targets. The recording sets the final cuts inside a scene; the voice sets when text
lands. `{…}` is a number read from the recording, never typed by hand.

| #   | Time      | Picture                                                                                         | On-screen text                                            | Voice                                                                                   |
| --- | --------- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| 1   | 0:00–0:06 | File cards with real CodePiler file names open one after another, left to right                 | AI reads your code **file by file**                       | V1: "Ask AI about your codebase, and it opens your files, one by one."                  |
| 2   | 0:06–0:12 | The row grows past the frame; one card stays closed and grey                                    | More calls. More waiting. **And one file missed.**        | none                                                                                    |
| 3   | 0:12–0:18 | All the cards slide into one sheet; the sheet becomes the logo's place, with the name beside it | Many files. **One prompt.**                               | V2: "CodePiler puts the files you choose into one prompt."                              |
| 4   | 0:18–0:25 | App: the project opens and the token counts fill in; push in on the tree                        | See what every file costs **in tokens**                   | none                                                                                    |
| 5   | 0:25–0:34 | App: tick `read-github.ts`, right-click, add its imports; the total changes                     | {all files}, {all tokens} → **{few files}, {few tokens}** | V3: "One file, plus the files it imports. About {few} tokens, instead of nearly {all}." |
| 6   | 0:34–0:40 | App: Select all, Task presets, **Map the architecture**, Copy                                   | New task: **Map the architecture**                        | V4: "Now, the whole picture. Choose Map the architecture, and copy one prompt."         |
| 7   | 0:40–0:43 | The prompt sheet lifts out of the app and closes to a thin line; music drops low                | Paste it into **any AI** (small: waiting time cut)        | none                                                                                    |
| 8a  | 0:43–0:49 | The line opens into the finished page, full frame, on the music's lift                          | One page back: **your code as a map**                     | V5: "One page comes back: your codebase, as a map you can click."                       |
| 8b  | 0:49–0:55 | Click a component: its connections light up, its panel opens                                    | Click a part. **See what it touches.**                    | none                                                                                    |
| 8c  | 0:55–1:00 | Pick a flow: its steps light up in order                                                        | Follow a flow, **step by step**                           | none                                                                                    |
| 8d  | 1:00–1:04 | Scroll to "Where to start"                                                                      | Know **what to read first**                               | none                                                                                    |
| 9   | 1:04–1:09 | App, wide, with the project still open                                                          | No upload. **No account.**                                | none                                                                                    |
| 10  | 1:09–1:14 | Terminal: `npx codepiler src -t architecture-map --copy`, with its real output                  | Or **one command**                                        | none                                                                                    |
| 11  | 1:14–1:22 | End card: logo, name, link; the right half stays free for YouTube's end screen                  | **Try it free: codepiler.in** · Open source               | V6: "CodePiler. Free and open source. Try it at codepiler dot in."                      |

## Look

| Part       | Value                                                                                                        |
| ---------- | ------------------------------------------------------------------------------------------------------------ |
| Ground     | `#ffffff`; panels `#f6f8fc`; lines `#dbe2eb`                                                                 |
| Text       | Inter 800, 88 px, `#0f172a`, tracking −2%; small text Inter 400, 32 px or more, `#56657a`                    |
| Accent     | `#2563eb`, on one phrase or object per shot                                                                  |
| Code       | JetBrains Mono, 28 px or more                                                                                |
| App scenes | The app at 1536×960 at the top of the frame, a 120 px caption strip below it; text never covers the app      |
| Motion     | One main move per shot, 0.4–0.6 s, `power3.out` in and `power2.inOut` for the camera; still while being read |
| Cuts       | A shared object joins the scenes: cards → sheet → app → sheet → line → map                                   |
| Text time  | 0.5 s plus 0.3 s a word, at least                                                                            |

Not allowed: dark ground, glows, gradients, tilted screens, text over the app or the map, more
than one new idea on screen at a time, whooshes or explosions.

## Sound

- **Music:** "Blue Skies" by HoliznaCC0 (CC0): calm and clean. It is quiet for 11.7 s and lifts there,
  where CodePiler first shows. A bar starts at 43.9 s, where the map opens.
- **Voice:** one take per line, so a line can be replaced without touching the others. The voice
  is made after the recording, because V3 quotes its numbers.
- **Levels:** the music drops to about a third under each line, starting 0.3 s before it and
  returning over 0.6 s. The mix is −14 LUFS (±1) with true peak at or below −1 dBTP.
- **Effects:** a soft click on real cursor clicks, nothing else.

## Build order

Each step ends with a check. Don't start the next one until it passes.

### 1. Prove the prompt

1. Add a fixture to `lib/fixtures.mjs`: `src` without tests and `package.json`, from one fixed
   commit. Build the prompt from it with the CLI and `-t architecture-map`.
2. Give that prompt to a model once, with no tools and no other files, and save the answer.
3. Check the page with a script: it is one complete HTML file, makes no network request, logs no
   errors, and every file path on it exists in the fixture. Then look at it at 1920×1080.
4. If it fails, fix the **preset**, not the page, and run again; three runs at most. If the third
   fails, stop and rethink scene 8.

**Done when** an unedited page passes, with a clear diagram, a clickable component and a flow.

### 2. Record

1. Build and serve the app, then write `youtube.mjs` with the helpers in `lib/app.mjs`: open the
   ZIP, clear, tick `read-github.ts`, add its imports, select all, pick the task, copy. Mark every
   step, and save the file and token totals with the marks.
2. Record the map in the same way: open, click a component, pick a flow, scroll to the reading
   list. Use the same cursor.
3. Take one run with `STILLS=1` to choose the zooms, then the final run without it.
4. Run the CLI for scene 10 and keep its real output.

**Done when** both recordings are 2560×1600, no step threw an error, and the totals are saved.

### 3. Voice and music

1. Make V1 in two or three voices and choose one.
2. Make V1 to V6, then transcribe them to check every word and get the word times. "CodePiler" and
   "codepiler dot in" must be said correctly; respell them for the voice if needed.
3. Measure the music's length, beats and lift, and set the final scene times.

**Done when** each line fits its scene with 0.4 s to spare.

### 4. Build the film

Use HyperFrames in `films/youtube/`, one file per scene group, so one scene can change alone:
`problem` (1–3), `app` (4–7), `map` (8), `close` (9–11). `index.html` holds only the scenes and the
sound. Write `SPEC.md` first, from the tables above.

Check stills while building; don't render the whole film to look at one scene.

**Done when** `hyperframes check` has no errors and a still from every scene passes the list below.

### 5. Review, then render once

1. Go through the quality list on stills and in the preview, and fix what fails.
2. **Stop for approval of the preview.**
3. Render the final MP4 once, then check the file itself: length, size, loudness, and that sound
   and picture land together.

### 6. YouTube files

- `thumbnail.png`, 1280×720: a stack of files, an arrow, the real map, and "1 PROMPT". Readable at
  168 px wide.
- `captions.srt`, from the voice's word times.
- `description.md`: title, description and chapters.

## Quality list

- [ ] The first 3 seconds make sense with no sound and no context
- [ ] Every word is readable with the video 360 px wide
- [ ] No text covers the app or the map, and nothing moves while it is being read
- [ ] Every number on screen and in the voice matches the recording's marks
- [ ] Every button, label and result is from the real app, the real CLI or the real page
- [ ] No names, emails, keys or other companies' products are visible
- [ ] The voice is clear over the music, on laptop speakers and with one earbud
- [ ] The film makes sense muted, and with the picture hidden the voice still names the product

## YouTube text

**Title:** Turn Your Whole Codebase Into One Architecture Map With AI

**Description:**

> Pick the files that matter, copy one prompt, and get back a map of your code you can click.
> CodePiler is free, open source and runs in your browser. Your code is never uploaded.
>
> Try it: https://codepiler.in/app
> The prompt from the video: https://codepiler.in/prompts/architecture-map
> Terminal: npx codepiler
> Source: https://github.com/noobcodervp/codepiler

**Chapters** (set again from the final cut):
0:00 The problem · 0:12 One prompt · 0:34 Map the architecture · 1:04 Private, or in the terminal

## Before it is published

1. The site is deployed with the new preset; the prompt link in the description opens.
2. The npm package is released with it, or scene 10 shows a command that fails for viewers.

## Rebuild it

1. Record the app and the map as the [guide](README.md) says: `npm run clips youtube youtube-map`.
   The map needs the model's answer saved as `.clips/youtube/architecture.html`.
2. Put these in `.clips/youtube/`: the voice lines (`voice/v1.norm.wav` to `v6.norm.wav`), stills of the
   app and the map (`app-still.png`, `map-still.png`), the start of the prompt (`prompt-head.txt`) and
   what the CLI printed (`term.err`). The cards also read the project's files, unpacked in
   `.clips/fixtures/src-tree/`.
3. `node scripts/clips/films/youtube/build.mjs <music file> <sound effects folder>` writes the film to
   `.clips/films/youtube/`. Check and render it there with HyperFrames, as for the other films.

## What the first runs showed

- **Run 1 failed, and the preset was changed.** The model said it had saved a file, though it had no
  way to, and gave no page. The preset now asks for the whole page in the answer. It also drew 29
  arrows, so the preset now asks for about 15.
- **Run 2 is the page in the film, unedited.** No errors, no network requests, and every path it names
  exists, apart from one made-up example. The labels at the diagram's right edge are cut off.
