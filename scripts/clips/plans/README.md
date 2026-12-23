# Demo clips: how to build one

Short clips of the real app, for the README and for posts. A script drives the app in Chrome
and records it, so any clip can be recorded again with a few commands after the UI changes.
A HyperFrames film then adds the zooms and the captions.

| #   | Plan                      | Shows                                       | In the README under                   | GIF            |
| --- | ------------------------- | ------------------------------------------- | ------------------------------------- | -------------- |
| 1   | [Hero](1-hero.md)         | From a project to a copied prompt           | the links at the top                  | `demo.gif`     |
| 2   | [Trim](2-trim.md)         | Finding and dropping the heaviest files     | Choosing files                        | `trim.gif`     |
| 3   | [Imports](3-imports.md)   | Adding the files a file imports             | Choosing files                        | `imports.gif`  |
| 4   | [Presets](4-presets.md)   | An expert system prompt and a ready task    | Prompt Wrapper                        | `presets.gif`  |
| 5   | [Secrets](5-secrets.md)   | Secret files skipped, a key in code flagged | Privacy and Performance               | `secrets.gif`  |
| 6   | [Terminal](6-terminal.md) | The same prompts from the npm package       | Use it from the terminal or from code | `terminal.gif` |

The [YouTube film](7-youtube.md) is planned separately: it is dark, longer, has sound and is not in the README.

The GIFs the README shows are in `.github/media/`. Everything else the scripts write goes to
`.clips/`, which git ignores.

## What you need

- Node 22.13 or later, and `npm install` done
- Google Chrome (`CHROME_PATH` points to it if it isn't found)
- `ffmpeg` (`FFMPEG_PATH` points to it if it isn't on the PATH)
- Internet access for the film steps: HyperFrames is downloaded by `npx`, and the film loads
  GSAP from a CDN. Recording needs none

## Rebuild a clip

These steps are for clips 2 to 5. The hero and the terminal clip differ; see their plans.

1. Build the app and serve it, in its own terminal:

    ```bash
    npm run build
    npx next start -p 4517
    ```

2. Record. Run one clip at a time and leave the computer alone: other work slows the take.

    ```bash
    BASE_URL=http://localhost:4517 npm run clips imports
    ```

    In PowerShell, set the variable first: `$env:BASE_URL = "http://localhost:4517"`.

3. Build the film from the recording, then check and render it:

    ```bash
    node scripts/clips/film.mjs imports
    cd .clips/films/imports
    npx hyperframes@0.10.15 check
    npx hyperframes@0.10.15 render . -q delivery --video-frame-format png -o ../../imports-film.mp4
    cd ../../..
    ```

    The check must report no errors. Warnings about no sound (`film_silent`), all captions
    being in one file (`timeline_track_too_dense`) and the contrast of words that are still
    fading in are expected.

4. Watch `.clips/imports-film.mp4`, then write the GIF to `.github/media/`:

    ```bash
    node scripts/clips/film.mjs imports --gif
    ```

The zooms and captions follow the recording's own times, so a new recording needs no edits
unless the UI moved. If it did, adjust the views in `films/<clip>.mjs`.

## Make a new clip

1. **Write the plan** in this folder first: the one point the clip makes, where it goes in the
   README, the steps, the shots and the captions. Aim for 10 to 17 seconds.
2. **Write the script**, `scripts/clips/<clip>.mjs`. `imports.mjs` is a short one to copy.
   It exports a function that gets:
    - `page`, the Puppeteer page;
    - `hand`, which moves a drawn cursor and clicks, hovers and types at a human pace;
    - `mark(step, box, values)`, which notes the time of a step. Call it just **before** the
      action. `values` are numbers a caption will quote;
    - what `prepare` returned, if the script exports one (the path of a fixture ZIP).

    Use the helpers in `lib/app.mjs`, and find things by their visible text, title or ARIA
    label, never by CSS class. Check the result and throw if it's wrong, so a UI change fails
    the run instead of recording a broken clip. End with 2 to 3 seconds on the result.

3. **Register it** in `CLIPS` in `record.mjs`.
4. **Record with `STILLS=1`** to also get a full-size PNG at each mark, and use them to choose
   the zooms. Take the final recording without it: the screenshots slow the run down.
5. **Describe the film** in `films/<clip>.mjs`: when it starts (`from`), its `shots` and its
   `captions`, each placed by a mark (`m.menu.t`). Text between `**` gets the accent color.
6. Follow "Rebuild a clip" from step 3, and add the GIF to the README under its feature.

## Rules that keep the clips alike

**Honest.** Only real output of the app or the package. Numbers in captions come from the
recording or the source, never typed by hand. Nobody else's product, no real names and no real
credentials: the repository is public.

**Camera.** `view(left, top, zoom)` is in page pixels (the page is 1280×800).

- Zoom only to make something readable, between 1.25 and 1.7. Past that, text goes soft.
- Put the top and left edges in gaps between rows, never through a button or a field.
- Start a move 0.1 to 0.3 s before its mark, so the camera leads the cursor.
- Go wide again when the result shows up in two places, such as a toast and the tree.

**Captions.** They sit in a strip under the app, never over it. 3 to 7 words, on screen for at
least half a second plus 0.3 s a word, with the part that matters in the accent color.

**Cursor.** Moves take 0.3 to 0.6 s. Keep typed text short: a 60-character line takes about 5 s.
If a clip drags, shorten the pauses before speeding up the cursor.

**GIF.** 960 wide, 15 frames a second, 96 colors: about 0.3 MB a second. No end card on the
feature clips.

## Problems we ran into

- **Blurry zooms.** Puppeteer's own `page.screencast()` and headless Chrome only give
  1280×800 frames. `lib/recorder.mjs` gets 2560×1600 from a normal window kept off screen
  (it can show up on a monitor placed to the left of the main one).
- **"Choose folder" can't be scripted**: it opens the system's folder picker. `openZip` in
  `lib/app.mjs` uses "Choose .zip" instead.
- **A token budget going from red to green can't be shown** with honest data: the smallest
  model window is 262K tokens, and files over 200 KB are skipped.
- **The editor moves a limited distance per wheel event**, so scroll it with more events, not
  bigger ones.
- **The hero says the copied prompt is missing a file.** The script reads the system clipboard,
  and another program may be holding it. Recording the hero also replaces what you had copied.

## Where things are

```
scripts/clips/
├── plans/            # this guide and a plan for each clip
├── record.mjs        # records the clips named on the command line
├── film.mjs          # recording + films/<clip>.mjs → the HyperFrames film, and the GIF
├── <clip>.mjs        # the steps of each recorded clip
├── films/<clip>.mjs  # its zooms and captions
├── films/views.mjs   # parts of the page the shots use
├── films/hero/       # the hero's film, edited by hand
└── lib/              # cursor, recorder, encoder, app helpers, fixtures, terminal
```
