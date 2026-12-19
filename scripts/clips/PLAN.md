# Demo clips: plan

Short clips of the real app for the README, the npm page and social posts. Each one is a
script that drives the app in Chrome, so every recording comes out the same and can be
re-recorded with one command after the UI changes. A HyperFrames film then adds zooms, a
caption strip and (for the hero) an end card.

| #   | Clip                   | Status                                                           |
| --- | ---------------------- | ---------------------------------------------------------------- |
| 1   | Hero: project → prompt | **Done.** `hero.mjs`, `films/hero/`, in the README as `demo.gif` |
| 2   | Trim the bloat         | Planned below                                                    |
| 3   | Pull in related files  | Planned below                                                    |
| 4   | Presets                | Planned below                                                    |
| 5   | Secrets stay out       | Planned below                                                    |
| 6   | Terminal               | Planned below (a coded animation, not a recording)               |

Build them in this order: 3 and 4 reuse the hero's sample project and need nothing new;
2 and 5 need a fixture ZIP (step A0 of the recipe); 6 is a different kind of film.

---

## Files

```
scripts/clips/
├── PLAN.md          # this file
├── record.mjs       # entry: records the clips named on the command line
├── hero.mjs         # clip 1's steps (copy it as the template for a new clip)
├── lib/cursor.mjs   # cursor overlay, glide, click, type
├── lib/recorder.mjs # full-resolution capture → master MP4
├── lib/encode.mjs   # MP4 + GIF with ffmpeg
└── films/hero/      # the HyperFrames film: SPEC.md, REVIEW.md, index.html, compositions/
```

Outside this folder: the `clips` script in `package.json`; `.clips/` and the films'
footage and working files in `.gitignore`; the films in `.prettierignore` (HyperFrames'
editor rewrites them); the README GIFs in `.github/media/`. Nothing in `src/` changes.

---

## Shared setup (every recorded clip)

### Recording

- **Driver:** `puppeteer-core` (already a dev dependency) runs the installed Chrome
  against a local production build, not the dev server: no dev overlay, no slow compile.
- **Window:** a 1280×800 viewport at device scale 2. Each run gets a fresh profile, so no
  saved tabs, theme or question from an earlier run shows up.
- **Capture:** `lib/recorder.mjs` asks Chrome for 2560×1600 frames and turns them into a
  30 fps MP4. Puppeteer's own `page.screencast()` only gets 1280×800 frames, too soft to
  zoom into; full-size frames need a headed window started with
  `--force-device-scale-factor=2`. The window opens off screen at x = −4000 (it can show up
  on a monitor to the left of the main one), with flags that stop Chrome pausing paints
  for a window it thinks is hidden.
- **Clipboard:** the script grants clipboard permissions, so Copy shows "Copied!".
- **Theme:** light (`THEME=dark` records a dark version).

### Looking human (`lib/cursor.mjs`)

- A drawn cursor (an off-screen window shows none) that follows the real mouse events,
  with a ripple on click.
- Glides take 320–620 ms on a slight curve; a 150 ms pause, then the click.
- Typing at 22–40 ms a key with a pause after punctuation. Chrome adds time per key, so a
  60-character line takes ~5 s: keep typed text short.
- Hold 0.7–1.2 s after anything the viewer must notice.
- Find elements by visible text, `title` or ARIA label, never CSS classes.

### Output (`.clips/`, gitignored)

| File                | What                                                                          |
| ------------------- | ----------------------------------------------------------------------------- |
| `<clip>.master.mp4` | 2560×1600, 30 fps, near-lossless: the film's footage                          |
| `<clip>.marks.json` | each step's time (seconds of the video) and the box (page pixels) it is about |
| `<clip>.mp4/.gif`   | the plain recording, 1280 / 880 wide                                          |
| `<clip>-<step>.png` | with `STILLS=1`: a 2560×1600 screenshot at each mark, for finding crop edges  |

---

## The recipe (how clip 1 was built; follow it for each new clip)

### A0. Fixture ZIP (clips 2 and 5 only)

The sample project is too small for clip 2 and has no secrets for clip 5. Add
`scripts/clips/fixtures.mjs`, which writes `.clips/fixtures/<name>.zip` with JSZip (already
a dependency), seeded so every run makes the same bytes. `record.mjs` runs it before
recording the clips that need it. The app imports a ZIP through **Choose .zip**: the script
clicks the real button and answers Chrome's file chooser, so the click is on camera:

```js
const [chooser] = await Promise.all([
    page.waitForFileChooser(),
    hand.click(await buttonByText(page, "Choose .zip"), "Choose .zip")
]);
await chooser.accept([zipPath]);
```

Never use **Choose folder**: it opens the OS folder picker (`showDirectoryPicker`), which a
script can't answer.

### A. The script (`scripts/clips/<clip>.mjs`)

1. Copy `hero.mjs`. Keep its helpers (`buttonByText`, `checkboxFor`, `selectedBar`,
   `boxAround`); move them to `lib/app.mjs` when the second clip needs them, rather than
   copying them again.
2. Export `async function (page, hand, mark)` and register it in `CLIPS` in `record.mjs`.
3. Wait for the app to be ready, hold 0.6 s, then for each step:
    - `await mark("<step>", box?)` **just before** the action, so the mark is the moment
      the cursor starts moving. Pass a box (from `boxAround(...handles)`) for any step the
      film should zoom into: it is what the camera frames.
    - the action through `hand` (`click`, `hover`, `moveTo`, `type`), then a hold.
4. Assert the result (counts, text, the clipboard), so a UI change fails the run instead
   of recording a broken clip.
5. End with a 2 s hold on the payoff.

### B. Record and look

1. `npm run build`, then `npx next start -p 4517` in another terminal (any free port; 3000
   and 3123 were taken on this machine).
2. `BASE_URL=http://localhost:4517 STILLS=1 npm run clips <clip>`.
3. Contact sheet, one frame a second, to check the pacing:

    ```bash
    ffmpeg -i .clips/<clip>.mp4 -vf "fps=1,scale=320:-1,tile=6x4" -frames:v 1 .clips/sheet.png
    ```

4. Too slow? Shorten holds and typing first; never speed up the cursor past the numbers
   above. Re-record until the sheet reads well.

### C. The film (`scripts/clips/films/<clip>/`)

1. Copy `films/hero/` without `assets/footage.mp4`, `assets/marks.json`, `.hyperframes/`
   and `REVIEW.md`; change `meta.json`'s `id` and `name`. Feature clips drop the end card:
   delete `compositions/endcard.html` and its host in `index.html`.
2. Copy `.clips/<clip>.master.mp4` → `assets/footage.mp4` and the marks →
   `assets/marks.json`.
3. Write `SPEC.md` first (hero's is the model): goal, size, time, shots with times taken
   from the marks, captions, what's banned, the frames to check.
4. Set the durations: the stage and the root to the footage length (`ffprobe`) minus any
   tail you don't want, the caption host to the stage's end.
5. **Camera** in `compositions/stage.html`: each shot is `shot(left, top, zoom)` in page
   pixels (the 1280×800 page). Rules that came out of clip 1's review:
    - Start each move 0.1–0.3 s **before** the mark (the camera leads the cursor);
      0.8–0.9 s, `power2.inOut`.
    - Zoom between 1.25 and 1.7: above that the 2× footage goes soft.
    - Put the top and left crop edges in a **gap between rows of UI**, never through a
      button, pill or dropdown. Find the gaps in the `STILLS` PNGs (2560×1600: halve the
      pixel position to get page pixels). Anchor to the bottom or right edge of the page
      when the target is there: `shot(1280 - 1280 / z, 800 - 800 / z, z)`.
    - When feedback appears in two places (a button and a toast), go wide for the moment
      it lands, then push in on the part that has to be read.
6. **Captions** in `compositions/captions.html`: one `.cap` per step, each a `clip` with
   `data-start`/`data-duration` from the marks; words in `<span class="w">`, the phrase
   that carries the meaning in `class="w a"` (accent). 3–7 words, held at least 0.5 s +
   0.3 s a word. Update the `captions` array in the script to the same times.
7. Keep the caption host running until the film ends (clip 1 had the strip vanish one
   frame early at the cut).

### D. Check and review (in the film folder)

Run the CLI through the plugin's launcher (`node <skills>/hyperframes/scripts/plugin-cli.mjs`):

1. `check --json`: no errors. Two warnings are expected and kept: `film_silent` (the
   README plays GIFs silent) and `timeline_track_too_dense` (all captions in one file).
2. `snapshot --at <each shot's middle>`, then `snapshot --review` (beats, cuts, phone
   width). Look at every frame: crops through controls, text too small at 960 px, anything
   that pops.
3. Fix, then snapshot only what changed. Write `REVIEW.md` (hero's is the model).

### E. Render and encode

1. `render . -q delivery --video-frame-format png -o ../../../../.clips/<clip>-film.mp4`
   (`png` frames keep UI text crisp).
2. GIF, 960 wide, 15 fps, 96 colours:

    ```bash
    ffmpeg -i .clips/<clip>-film.mp4 -filter_complex "fps=15,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle" -loop 0 .github/media/<clip>.gif
    ```

    About 0.3 MB a second with zooms; a 9 s feature clip lands near 3 MB. 12 fps saves
    ~15% but makes zooms steppy.

3. Pull a frame or two from the GIF and read them at full size before using it.

### F. Into the README

Under the feature's own heading, after its heading and before its bullet list, linked to
the app:

```md
[![<what happens in the clip, as a sentence>](.github/media/<clip>.gif)](https://codepiler.in/app)
```

### G. Commit

Commit the script, the film folder (its footage is ignored), the GIF and the README line.
Run `npm run check-format` and `npm run lint` first.

---

## Clip 1 — Hero (done)

Sample project → Clear → tick `todo-service.ts`, `todos.ts`, `types.ts` → type "Why does
toggling a todo that doesn't exist crash the server?" → Ctrl+Enter → Copied! and the
toast. Film: 1920×1320, 23.2 s; zooms on the file panel, the question box, then the toast;
end card. Details: `films/hero/SPEC.md` and `REVIEW.md`. Not in it, on purpose: pasting
into ChatGPT or Claude (someone else's product, and it needs a login).

### Rebuilding it after a UI change

1. Steps B1–B2 with `hero`.
2. Copy `.clips/hero.master.mp4` and `.clips/hero.marks.json` into `films/hero/assets/`
   as `footage.mp4` and `marks.json`.
3. If the marks moved, move the camera times in `stage.html` and the caption times in
   `captions.html` with them. Today's values: camera 2.5, 10.2, 15.75, 17.7; captions 0,
   2.5, 5.8, 10.3, 15.75; for marks tree 2.41, pick 5.85, ask 10.42, copy 15.77, copied
   17.06.
4. Steps D and E, writing `.github/media/demo.gif`.

---

## Clip 2 — Trim the bloat (≈ 9 s)

**Point:** see which files cost the most and drop them in one move.
**README:** under "Choosing files" → `.github/media/trim.gif`.

**Fixture** `.clips/fixtures/shop-api.zip` (A0): a small online-shop API, ~30 files.
Most are 100–1,500 tokens; four are big, so the By size list has a clear top:
`src/data/countries.json` (~24K tokens), `src/legacy/report-builder.ts` (~11K),
`docs/CHANGELOG.md` (~7K), `src/generated/api-types.ts` (~6K). Every file under 200 KB
(bigger ones are skipped at import). Realistic file names and code-shaped content; no
real company's name.

**Script `trim.mjs`:**

1. `open` → **Choose .zip** with the fixture (A0). Wait for the tree and token counts.
2. `bysize` → click **By size** (the view switch above the tree). Hold 1 s: the list is
   sorted by tokens with a bar per file.
3. `range` → click the token-range button (title "Show only files within a token range",
   label "Any size") → **Custom range…** → type `5k` in **Min tokens**. Four files remain.
4. `drop` → click **Deselect shown** in the toolbar (or the list's "Deselect all shown
   files" checkbox). Box: the selected-files bar.
5. `clear` → the X ("Clear custom range"). The whole list is back; the four big files are
   unticked.
6. Assert the selected total dropped by at least 45K tokens and the four big files are
   unselected. Hold 2 s on the ≈ tokens pill.

The first outline ended on the Token Budget bar going from red to green. That can't happen
with honest data: the smallest model window is 262K tokens and files over 200 KB are
skipped, so no fixture gets near it. The pill's total dropping is the payoff instead.

**Film:** 1920×1320 like the hero, no end card.

| Shot | From mark | Camera                                                  | Caption                             |
| ---- | --------- | ------------------------------------------------------- | ----------------------------------- |
| 1    | 0         | wide while the ZIP opens                                | Open any project                    |
| 2    | `bysize`  | push to the file panel, bottom-left, ×1.6               | Sort files **by token cost**        |
| 3    | `range`   | hold                                                    | Show **only the big ones**          |
| 4    | `drop`    | hold; the bar's total drops                             | Drop them **in one click**          |
| 5    | `clear`   | pull out to wide, then push to the ≈ tokens pill (×1.4) | **62K → 12K tokens** (real numbers) |

Write shot 5's caption from the asserted numbers, never from this table.

---

## Clip 3 — Pull in related files (≈ 8 s)

**Point:** right-click a file to add what it imports, instead of hunting for it.
**README:** under "Choosing files", after clip 2 → `.github/media/imports.gif`.
**Data:** the sample project (no fixture).

**Script `imports.mjs`:**

1. `open` → **Try a sample project**; wait for tokens (as in the hero).
2. `clear` → **Clear**.
3. `pick` → tick `index.ts` only. Box: the file panel.
4. `menu` → glide to the `index.ts` name, then
   `page.mouse.click(x, y, { button: "right" })`. The context menu opens.
5. `add` → click **Add imports 2 levels deep (N)**; if it isn't offered (no second
   level), **Add its imports (N)**. Expected: `routes/todos.ts`,
   `services/todo-service.ts` and `types.ts` get ticked.
6. Assert the "N selected" bar went from 1 to 4. Hold 1.5 s.
7. `undo` → click **Undo** in the tree toolbar; assert 1 selected. Hold 1 s.

**Film:** no end card.

| Shot | From mark | Camera                                       | Caption                               |
| ---- | --------- | -------------------------------------------- | ------------------------------------- |
| 1    | 0         | wide                                         | Start from **one file**               |
| 2    | `pick`    | push to the file panel, ×1.6 (as the hero's) | (holds)                               |
| 3    | `menu`    | hold; the menu opens inside the frame        | Right-click: **add its imports**      |
| 4    | `add`     | hold; three rows tick                        | Every file it needs, **in one click** |
| 5    | `undo`    | hold                                         | Changed your mind? **Undo**           |

Check the menu fits inside the ×1.6 frame at `menu`; if it opens to the right of the
panel, drop the zoom to ×1.35 and frame the menu's box.

---

## Clip 4 — Presets (≈ 9 s)

**Point:** expert system prompts and tasks, one click each.
**README:** under "Prompt Wrapper" → `.github/media/presets.gif`.
**Data:** the sample project.

**Script `presets.mjs`:**

1. `open` → **Try a sample project**; wait for tokens.
2. `panel` → click **System prompt** (the button in the prompt header, title "Set who the
   AI should be…"). The System Prompt / Task panel opens. Box: the panel.
3. `system` → **Language presets** → **JavaScript / TypeScript**. The System Prompt text
   fills. Hold 1 s.
4. `task` → **Task presets** (in the panel's Task column) → **Find and fix bugs**. The
   Task text fills. Hold 1 s.
5. `done` → close the panel the way the UI offers (check in the stills); the header button
   now reads "System: JavaScript / TypeScript". Scroll the prompt preview to its top to
   show the system prompt above the code.
6. Assert both textareas are non-empty and the header button's text changed.

**Film:** no end card.

| Shot | From mark | Camera                                  | Caption                               |
| ---- | --------- | --------------------------------------- | ------------------------------------- |
| 1    | 0         | wide                                    | Tell the AI **who to be**             |
| 2    | `system`  | push to the System Prompt column (×1.4) | 12 **expert system prompts**          |
| 3    | `task`    | pan to the Task column, same zoom       | 18 **ready-made tasks**               |
| 4    | `done`    | pull out to wide on the prompt preview  | Both wrap your code **in one prompt** |

The 12 and 18 come from the README; recount `SYSTEM_PRESETS` and `TASK_PRESETS` in
`src/lib/prompt-presets.ts` before writing them.

---

## Clip 5 — Secrets stay out (≈ 8 s)

**Point:** dependencies, build output and secret files never reach the prompt, and a key
pasted into code is flagged.
**README:** under "Privacy and Performance" → `.github/media/secrets.gif`.

**Fixture** `.clips/fixtures/leaky-app.zip` (A0): a small app that looks careless:
`.env` (`DATABASE_URL=…`), `.env.example`, `config/id_rsa`, `credentials.json`,
`node_modules/` (a few hundred tiny files), `dist/bundle.js`, `package-lock.json`, and
`src/` with ~8 files, one of which (`src/payments.ts`) has a hard-coded key in a format
`src/lib/detect-secrets.ts` recognises (read it and pick a pattern it matches; use an
obviously fake value).

**Script `secrets.mjs`:**

1. `open` → **Choose .zip** with the fixture.
2. `summary` → hold on the import card: "N key files pre-selected. M skipped
   (dependencies, binaries, build output, lockfiles, secrets such as .env, …)". Box: the
   card.
3. `tree` → hold on the tree: only `src/`, `.env.example`, `package.json`; no `.env`,
   `id_rsa`, `credentials.json`, `node_modules` or `dist`.
4. `warn` → make sure `src/payments.ts` is selected; the prompt view shows "1 selected file
   looks like it contains secrets: src/payments.ts (…)". Box: the warning.
5. Assert: none of the skipped names is in the tree; the warning names `payments.ts`;
   `page.on("request")` saw no request to another origin during the import (if it did,
   drop the "nothing leaves your browser" claim; don't film around it).

**Film:** no end card.

| Shot | From mark | Camera                         | Caption                                    |
| ---- | --------- | ------------------------------ | ------------------------------------------ |
| 1    | 0         | wide                           | A project **full of secrets**              |
| 2    | `summary` | push to the import card (×1.7) | `.env`, keys and node_modules: **skipped** |
| 3    | `tree`    | down to the tree, same zoom    | Only **your code** gets in                 |
| 4    | `warn`    | pan to the warning (×1.4)      | A key in the code? **You're warned**       |

---

## Clip 6 — Terminal (≈ 10 s, a coded film)

**Point:** the same prompts from the command line.
**README:** under "Use it from the terminal or from code" → `.github/media/terminal.gif`;
also the package's README (`packages/codepiler/README.md`), which needs an absolute URL:
`https://raw.githubusercontent.com/noobcodervp/codepiler/master/.github/media/terminal.gif`.

Not a browser recording: a HyperFrames film of a terminal, built from **real output**, so
nothing shown is invented.

1. Write the sample project to `.clips/fixtures/sample-todo-api/` (from
   `src/lib/sample-project.ts`).
2. `npm run build:package`, then in that folder capture:
    - `node <repo>/packages/codepiler/bin/codepiler.js ls .` (stdout: files with tokens);
    - `node <repo>/packages/codepiler/bin/codepiler.js src -t find-and-fix-bugs > prompt.md`
      (stderr: the summary) and the first 12 lines of `prompt.md`.

    Save both to `films/terminal/assets/output.txt`.

3. `films/terminal/`: 1920×1080, a dark terminal window on a light ground (the app's
   colours), JetBrains Mono 30 px. Search the registry first
   (`catalog --query terminal`, `catalog --query typing`). Scenes: the `ls` command types
   out and its output appears line by line; then the build command and its summary; then
   `prompt.md` scrolls in with its `===== FILE:` headers.
4. Captions in the same strip style: "See every file's tokens", "Build the prompt **in
   one command**", "The same prompt as the app".
5. Steps D–F as for the others.

---

## Decided

- **Data:** the sample project wherever it's enough; seeded fixture ZIPs otherwise. No
  network during recording.
- **Theme:** light only for now.
- **Captions** in a strip under the app, never over it; **zooms** only to make something
  readable.
- **GIFs:** 960 wide, 15 fps, 96 colours. The hero is ~7 MB: smoothness won over the
  earlier 5 MB goal.
