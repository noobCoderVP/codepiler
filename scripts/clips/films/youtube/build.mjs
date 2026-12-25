// A command-line script: console output is its interface.
/* eslint-disable no-console */

// Builds the YouTube film's HyperFrames project in .clips/films/youtube/ from the two
// recordings, the voice lines and the music. Every number and click time comes from the
// recordings' marks, so a new recording needs no edits here. See plans/7-youtube.md.
//
// Usage: node scripts/clips/films/youtube/build.mjs <music file> <sound effects folder>

import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { ask, bigger, compare, cost, pick, size } from "./app.mjs";
import { brand, problem } from "./problem.mjs";
import { map } from "./map.mjs";
import { merge } from "./merge.mjs";
import { close } from "./close.mjs";
import { sec } from "./shared.mjs";

const [music, sfx] = process.argv.slice(2);
if (!music || !sfx) throw new Error("Pass the music file and the sound effects folder");

const CLIPS = ".clips";
const OUT = join(CLIPS, "films", "youtube");
const read = (name) => JSON.parse(readFileSync(join(CLIPS, name), "utf8"));
const marks = { app: read("youtube-dark.marks.json"), map: read("youtube-map-dark.marks.json") };

// The music's bars are 2.4 s. It lifts at 19.2 s, for the product, goes quiet at 57.6 s, to explain,
// and comes back at 76.8 s, with the diagram.
const QUIET = 57.6;
const RETURN = 76.8;
const SCENES = [
    { id: "problem", start: 0, end: 19.2, make: problem },
    { id: "brand", start: 19.2, end: 24, make: brand },
    { id: "size", start: 24, end: 33.6, make: size },
    { id: "pick", start: 33.6, end: 43.2, make: pick },
    { id: "ask", start: 43.2, end: 46.8, make: ask },
    { id: "compare", start: 46.8, end: 52.8, make: compare },
    { id: "bigger", start: 52.8, end: QUIET, make: bigger },
    { id: "merge", start: QUIET, end: 64.8, make: merge },
    { id: "cost", start: 64.8, end: RETURN, make: cost },
    { id: "map", start: RETURN, end: 91.2, make: map },
    { id: "close", start: 91.2, end: 103.2, make: close }
];
const END = 103.2;

/**
 * When each voice line starts, and how long it is (voice.py prints the lengths). The lines after
 * the lift and the return wait a moment, so the music is heard before it dips.
 */
const VOICE = [
    { id: "v1", at: 0.4, length: 2.35 },
    { id: "v2", at: 3.1, length: 4.42 },
    { id: "v3", at: 8.4, length: 5.33 },
    { id: "v4", at: 14.6, length: 1.49 },
    { id: "v5", at: 20.3, length: 2.52 },
    { id: "v6", at: 24.4, length: 6.31 },
    { id: "v7", at: 33.9, length: 7.34 },
    { id: "v8", at: 43.4, length: 6.78 },
    { id: "v9", at: 53, length: 3.03 },
    { id: "v14", at: 57.9, length: 6.53 },
    { id: "v13", at: 65.1, length: 9.13 },
    { id: "v10", at: 78, length: 3.93 },
    { id: "v12", at: 82.4, length: 1.45 },
    { id: "v15", at: 88, length: 1.32 },
    { id: "v11", at: 91.5, length: 4.8 },
    { id: "v16", at: 96.9, length: 4.78 }
];

mkdirSync(join(OUT, "compositions"), { recursive: true });
mkdirSync(join(OUT, "assets"), { recursive: true });
const asset = (from, to = basename(from)) => copyFileSync(from, join(OUT, "assets", to));
asset(join(CLIPS, "youtube-dark.master.mp4"), "app.mp4");
asset(join(CLIPS, "youtube-map-dark.master.mp4"), "map.mp4");
asset(join(CLIPS, "youtube", "map-still-dark.png"), "map-still.png");
asset(join(CLIPS, "youtube", "sora.woff2"));
asset("scripts/clips/films/hero/assets/logo.png");
asset(music, "music.mp3");
asset(join(sfx, "Click", "click-mouse-soft.wav"), "click.wav");
asset(join(sfx, "Tech", "digital-blip-subtle.wav"), "tick.wav");
asset(join(sfx, "Pop", "pop-medium-in.wav"), "step.wav");
for (const { id } of VOICE) asset(join(CLIPS, "youtube", "voice2", `${id}.norm.wav`), `${id}.wav`);

const clicks = [];
const ticks = [];
const steps = [];
for (const { id, start, end, make } of SCENES) {
    const scene = make({ marks, start, duration: sec(end - start) });
    writeFileSync(join(OUT, "compositions", `${id}.html`), scene.html);
    for (const at of scene.clicks ?? []) clicks.push(sec(start + at));
    for (const at of scene.ticks ?? []) ticks.push(sec(start + at));
    for (const at of scene.steps ?? []) steps.push(sec(start + at));
}

/** Music volume over time: low under each line, full in the gaps, then a fade. */
function musicLane() {
    const FULL = 0.75;
    const LOW = 0.27;
    const points = [{ t: 0, v: 1 }];
    // the track is quiet by itself in its opening and before the return: a small dip is enough
    for (const { at, length } of VOICE) {
        const [full, low] = at < 19 || (at > QUIET && at < RETURN) ? [1, 0.7] : [FULL, LOW];
        const last = points.at(-1);
        // lines closer together than the music takes to rise share one dip
        if (at - 0.3 <= last.t) points.pop();
        else points.push({ t: sec(at - 0.3), v: full });
        points.push({ t: at, v: low }, { t: sec(at + length), v: low });
        points.push({ t: sec(at + length + 0.5), v: full });
    }
    points.push({ t: 101, v: FULL }, { t: END, v: 0 });
    return points;
}
const lane = JSON.stringify({
    version: 1,
    lanes: [{ target: "volume", points: musicLane() }]
}).replaceAll('"', "&quot;");

const audio = [
    `<audio id="music" src="assets/music.mp3" data-start="0" data-duration="${END}" data-track-index="5" data-automation="${lane}"></audio>`,
    ...VOICE.map(
        (v) =>
            `<audio id="${v.id}" src="assets/${v.id}.wav" data-start="${v.at}" data-duration="${v.length}" data-track-index="4" data-volume="1"></audio>`
    ),
    ...clicks.map(
        (at, i) =>
            `<audio id="click-${i}" src="assets/click.wav" data-start="${at}" data-duration="0.099" data-track-index="6" data-volume="0.5"></audio>`
    ),
    ...ticks.map(
        (at, i) =>
            `<audio id="tick-${i}" src="assets/tick.wav" data-start="${at}" data-duration="0.136" data-track-index="7" data-volume="0.35"></audio>`
    ),
    ...steps.map(
        (at, i) =>
            `<audio id="step-${i}" src="assets/step.wav" data-start="${at}" data-duration="0.06" data-track-index="8" data-volume="0.4"></audio>`
    )
];

writeFileSync(
    join(OUT, "index.html"),
    `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 1920px; height: 1080px; overflow: hidden; background: #0b0f19; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${END}" data-width="1920" data-height="1080">
${SCENES.map(
    ({ id, start, end }) =>
        `      <div id="${id}" data-composition-id="${id}" data-composition-src="compositions/${id}.html" data-start="${start}" data-duration="${sec(end - start)}" data-track-index="0" data-track-kind="graphics" data-width="1920" data-height="1080"></div>`
).join("\n")}
      ${audio.join("\n      ")}
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = gsap.timeline({ paused: true });
    </script>
  </body>
</html>
`
);
copyFileSync("scripts/clips/films/hero/hyperframes.json", join(OUT, "hyperframes.json"));
console.log(`${OUT}: ${END} s, ${clicks.length} clicks`);
