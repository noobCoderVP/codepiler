# Hero film: spec

GOAL: a developer who lands on the README understands CodePiler's whole loop in one
watch (open a project → see token costs → tick files → ask → copy one prompt) and wants
to try it.

OUTPUT: HyperFrames, 1920 × 1320, 30 fps. The top 1920 × 1200 is the app (16:10, the
recording's shape); the bottom 120 px is a caption strip, so captions never cover the UI.
Delivered as a looping GIF (960 wide) for the README and an MP4.

TIME: 23.2 s × 30 = 696 frames. No music: the README plays it as a silent GIF.

LOOK: the app's own light theme, so the film reads as the product, not a mockup.

- Strip: ground #ffffff, a 2 px rule #e2e8f0 on top, a 4 px progress line in the accent
  along that rule (it fills over the app part of the film, so a looping viewer knows
  where they are).
- Captions: Inter 700, 50 px (3.8% of the height), ink #0f172a, one phrase per caption in
  the accent #2563eb, left-aligned at x = 72. "codepiler.in" right-aligned at x = 1848,
  Inter 400, 30 px, #56657a.
- End card: ground #ffffff. Logo 168 px (the site's icon; its backing is #fcfcfd, so it
  vanishes on white) beside "CodePiler" Inter 900 112 px, tracking −2%, ink. Under it the README's
  tagline, Inter 400 44 px, #56657a; then "codepiler.in" Inter 700 40 px accent, and
  "· free, open source, runs in your browser" Inter 400 40 px #56657a.

OBJECTS: the real app, recorded (`npm run clips hero`), with its own drawn cursor.

MOTION:

- Camera: one wrapper around the footage, scale and x/y only, `power2.inOut`, 0.8–0.9 s
  a move. The camera starts each move 0.1–0.3 s before the cursor, so it leads the action.
- Caption in: words go from #cbd5e1 to their colour, 0.07 s apart, no position change.
  Caption out: the whole line blurs 0 → 8 px and fades in 0.15 s, `power2.in`.
- End card: a white flood over the app in 0.35 s `power2.inOut`; the logo lands
  (scale 0.9 → 1, opacity 0 → 1, 0.5 s `expo.out`), the name blurs in 8 → 0 px in 0.18 s,
  then the tagline and the link grey-to-ink by word.

SHOTS (footage time = film time; marks from `.clips/hero.marks.json`):

| Frames  | Time      | Camera                                                                | Caption                                   |
| ------- | --------- | --------------------------------------------------------------------- | ----------------------------------------- |
| 0–75    | 0–2.5     | wide; cursor clicks Try a sample project                              | Open a project **in your browser**        |
| 75–309  | 2.5–10.3  | 0.8 s push to the file panel, × 1.58, bottom-left (tree + total bar)  | See what every file costs **in tokens** (2.5–5.8), then Tick **only the files that matter** (5.8–10.3) |
| 309–472 | 10.3–15.75| 0.9 s pan to the question box, × 1.25, bottom-right                   | Ask **your question**                     |
| 472–609 | 15.75–20.3| 0.9 s pull out to wide before Ctrl+Enter; Copied! and the toast land  | Copy **one clean prompt** for any AI      |
| 609–696 | 20.3–23.2 | white flood, end card holds 2.5 s                                     | (the card)                                |

BANNED: the defaults in the HyperFrames spec list, and: zooming so far the text goes soft;
captions over the UI; click rings added on top of the app's own cursor; a dark ground;
motion on any caption while it is being read.

QA: frames at 1.0, 3.5, 7.5, 13.0, 18.0, 22.0 s; each caption readable at 360 px wide;
the tree's token counts readable at 3.5 s; Copied! and the toast both in frame at 18.0 s.
