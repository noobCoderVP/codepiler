// A command-line script: console output is its interface.
/* eslint-disable no-console */

// Builds the YouTube film's HyperFrames project in .clips/films/youtube/ from the two
// recordings, the voice lines and the music. Every number and click time comes from the
// recordings' marks, so a new recording needs no edits here. See plans/7-youtube.md.
//
// Usage: node scripts/clips/films/youtube/build.mjs <music file> <sound effects folder>

import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { cards, problem } from "./problem.mjs";
import { app } from "./app.mjs";
import { map } from "./map.mjs";
import { close } from "./close.mjs";
import { sec } from "./shared.mjs";

const [music, sfx] = process.argv.slice(2);
if (!music || !sfx) throw new Error("Pass the music file and the sound effects folder");

const CLIPS = ".clips";
const OUT = join(CLIPS, "films", "youtube");
const read = (name) => JSON.parse(readFileSync(join(CLIPS, name), "utf8"));
const marks = { app: read("youtube.marks.json"), map: read("youtube-map.marks.json") };

// The music lifts at 11.7 s, and a bar starts at 43.9 s: the product and the map land there.
const SCENES = [
    { id: "problem", start: 0, end: 18, make: problem },
    { id: "app", start: 18, end: 43.9, make: app },
    { id: "map", start: 43.9, end: 65, make: map },
    { id: "close", start: 65, end: 83, make: close }
];
const END = 83;

/** When each voice line starts, and how long it is. */
const VOICE = [
    { id: "v1", at: 0.5, length: 4.4 },
    { id: "v2", at: 12.3, length: 3.3 },
    { id: "v3", at: 26.2, length: 7.4 },
    { id: "v4", at: 34.4, length: 4.6 },
    { id: "v5", at: 44.6, length: 3.8 },
    { id: "v6", at: 75.8, length: 4.5 }
];

mkdirSync(join(OUT, "compositions"), { recursive: true });
mkdirSync(join(OUT, "assets"), { recursive: true });
const asset = (from, to = basename(from)) => copyFileSync(from, join(OUT, "assets", to));
asset(join(CLIPS, "youtube.master.mp4"), "app.mp4");
asset(join(CLIPS, "youtube-map.master.mp4"), "map.mp4");
asset(join(CLIPS, "youtube", "app-still.png"));
asset(join(CLIPS, "youtube", "map-still.png"));
asset("scripts/clips/films/hero/assets/logo.png");
asset(music, "music.mp3");
asset(join(sfx, "Click", "click-mouse-soft.wav"), "click.wav");
asset(join(sfx, "Click", "keyboard-typing-steady-medium.wav"), "typing.wav");
for (const { id } of VOICE) asset(join(CLIPS, "youtube", "voice", `${id}.norm.wav`), `${id}.wav`);

const clicks = [];
for (const { id, start, end, make } of SCENES) {
    const scene = make({ marks, duration: sec(end - start), cards });
    writeFileSync(join(OUT, "compositions", `${id}.html`), scene.html);
    for (const at of scene.clicks ?? []) clicks.push(sec(start + at));
}

/** Music volume over time: low under each line, nearly silent before the map, then a fade. */
function musicLane() {
    const FULL = 0.62;
    const LOW = 0.2;
    const points = [
        { t: 0, v: 0.9 },
        { t: 11.4, v: 0.9 },
        { t: 11.7, v: FULL }
    ];
    // the first line sits over the music's own quiet opening, so it needs no dip
    for (const { at, length } of VOICE.slice(1)) {
        points.push({ t: sec(at - 0.3), v: FULL }, { t: at, v: LOW });
        points.push({ t: sec(at + length), v: LOW }, { t: sec(at + length + 0.6), v: FULL });
    }
    points.push(
        { t: 42, v: FULL },
        { t: 42.4, v: 0.12 },
        { t: 43.8, v: 0.12 },
        { t: 43.9, v: FULL }
    );
    points.push({ t: 80.9, v: FULL }, { t: END, v: 0 });
    return points.sort((a, b) => a.t - b.t).filter((p, i, all) => i === 0 || p.t > all[i - 1].t);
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
    `<audio id="typing" src="assets/typing.wav" data-start="70" data-duration="1.3" data-track-index="6" data-volume="0.35"></audio>`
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
      html, body { width: 1920px; height: 1080px; overflow: hidden; background: #ffffff; }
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
