# Clip 1: Hero

**Point:** a project becomes one prompt, ready to paste.
**README:** under the links at the top. **GIF:** `.github/media/demo.gif`, 23.2 s.
**Project:** the app's sample project.
**Files:** [hero.mjs](../hero.mjs), [films/hero/](../films/hero/)

## Steps

1. Click **Try a sample project** and wait for the token counts.
2. Click **Clear**.
3. Tick `todo-service.ts`, `todos.ts` and `types.ts`.
4. Type "Why does toggling a todo that doesn't exist crash the server?".
5. Press Ctrl+Enter. The button says "Copied!" and a toast appears.

The script fails if 3 files aren't selected, or if the clipboard lacks a file or the question.

## Film

This film was made by hand, before `film.mjs` existed, and it is the only one with an end card.
[SPEC.md](../films/hero/SPEC.md) has its shots and captions, [REVIEW.md](../films/hero/REVIEW.md)
what was checked. Pasting into ChatGPT or Claude is left out on purpose: it's someone else's
product and needs a login.

## Rebuild

1. Record `hero` as the [guide](README.md) says.
2. Copy the recording into the film:

    ```bash
    cp .clips/hero.master.mp4 scripts/clips/films/hero/assets/footage.mp4
    cp .clips/hero.marks.json scripts/clips/films/hero/assets/marks.json
    ```

3. The times are not read from the marks here. If the marks moved, move the camera times in
   `compositions/stage.html` and the caption times in `compositions/captions.html` with them.
   Today: camera at 2.5, 10.2, 15.75 and 17.7; captions at 0, 2.5, 5.8, 10.3 and 15.75; for the
   marks tree 2.41, pick 5.85, ask 10.42, copy 15.77 and copied 17.06.
4. In `scripts/clips/films/hero/`, check, then render to `../../../../.clips/hero-film.mp4`.
5. `node scripts/clips/film.mjs hero --gif` writes `hero.gif`; rename it to `demo.gif`.
