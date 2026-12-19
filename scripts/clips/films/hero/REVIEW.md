# Hero film: review

Read this before changing the film.

## Creative calls

- **Captions under the app, not over it.** A 120 px strip below the 1920×1200 recording,
  so no caption ever covers the UI it describes. The cost is a taller frame (1920×1320).
- **Zooms only to read, never for drama.** Four camera moves, each starting 0.1–0.3 s
  before the cursor: file panel (×1.69), question box (×1.25), back to wide for the copy
  (so Copied! and the toast land in one frame), then the toast and the prompt (×1.25).
  Top and left crop edges fall in gaps between rows of UI, never through a control. The
  file-panel shot's right edge does cut editor lines, including, for ~2 s after Clear,
  the editor's "No files in your prompt yet" message: a wider crop would cut through the
  filter controls above the tree instead.
- **No sound.** The README plays it as a silent GIF; `check` warns `film_silent`, kept on
  purpose.
- **End card** with the logo, the README's tagline and the site, held 2.5 s, so the loop
  has a clear "this is what it was" before it starts again.
- Not built: an intro title card (it would delay the product by 2 s at the top of a
  README), a music or sound version for social posts.

## What was measured, what was only looked at

- `hyperframes check`: no errors. Warnings kept: `film_silent` (above) and
  `timeline_track_too_dense` (the five captions share one file, the film's one caption
  track).
- Looked at: frames at 1, 3.5, 7.5, 13, 17.2, 18, 19.5, 22.5 s; the review sheets (beats,
  the cut to the end card, phone width). Every caption reads at 360 px wide.
- The 960 px GIF: frames at 7.5 s and 19.5 s checked for text and colour; token counts,
  file names, the question and the toast all read.
- Not checked: how the GIF looks in GitHub's dark theme (the film is light on purpose;
  it's a picture of the light app).

## Weakest shot

The wide shot at 16.6–17.7 s: at 960 px the green Copied! button reads as a colour change
rather than a word. The push to the toast right after carries the message, so it stays.
With more time: record at a smaller page width so the wide shots are larger.

## If the recording changes

The camera and caption times are copied from `assets/marks.json` by hand. A new
recording with different step times needs them moved; see "Clip 1 → Rebuilding it after
a UI change" in `scripts/clips/PLAN.md`.
