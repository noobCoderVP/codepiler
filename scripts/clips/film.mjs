// A command-line script: console output is its interface.
/* eslint-disable no-console */

// Builds a clip's film: a HyperFrames project with the recording, its zooms and its captions,
// from films/<clip>.mjs. The times come from the recording's marks, so a new recording moves
// the zooms and captions with it. See plans/README.md.
//
// Usage: node scripts/clips/film.mjs <clip>         writes .clips/films/<clip>/, to render
//        node scripts/clips/film.mjs <clip> --gif   .clips/<clip>-film.mp4 → .github/media/<clip>.gif

import { copyFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { encodeGif } from "./lib/encode.mjs";
import { terminalFilm } from "./lib/terminal.mjs";

const OUT = ".clips";
const HERE = dirname(fileURLToPath(import.meta.url));
const FADE = 0.15;

const [clip, flag] = process.argv.slice(2);
if (!clip) throw new Error("Which clip? For example: node scripts/clips/film.mjs imports");

const sec = (n) => Number(n.toFixed(3));
const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** "Tick **these files**" → one span per word, with the words between ** in the accent. */
function captionWords(text) {
    return text
        .split("**")
        .flatMap((part, i) =>
            part
                .split(/(\s+)/)
                .filter(Boolean)
                .map((word) =>
                    word.trim() ? `<span class="w${i % 2 ? " a" : ""}">${escape(word)}</span>` : " "
                )
        )
        .join("");
}

function captionsHtml(captions, duration) {
    const timed = captions.map((c, i) => ({
        ...c,
        duration: sec((captions[i + 1]?.at ?? duration) - c.at),
        last: i === captions.length - 1
    }));
    const groups = timed
        .map(
            (c, i) =>
                `<div id="cap-${i}" class="clip cap" data-start="${c.at}" data-duration="${c.duration}" data-track-index="0"><span class="line">${captionWords(c.text)}</span></div>`
        )
        .join("\n      ");
    return `<template>
  <style>
    #root { position: absolute; inset: 0; font-family: "Inter", sans-serif; }
    #cap-strip { position: absolute; left: 0; top: 1200px; width: 1920px; height: 120px; background: #ffffff; border-top: 2px solid #e2e8f0; }
    #cap-progress { position: absolute; left: 0; top: -3px; width: 1920px; height: 4px; background: #2563eb; }
    #cap-site { position: absolute; right: 72px; top: 0; height: 118px; display: flex; align-items: center; font-size: 30px; color: #56657a; }
    .cap { position: absolute; left: 72px; top: 0; height: 118px; display: flex; align-items: center; font-size: 50px; font-weight: 700; letter-spacing: -0.01em; color: #0f172a; white-space: nowrap; }
    .cap .line { white-space: pre; }
    .cap .a { color: #2563eb; }
  </style>
  <div id="root" data-composition-id="captions" data-start="0" data-duration="${duration}" data-width="1920" data-height="1320">
    <div id="cap-strip">
      <div id="cap-progress"></div>
      <div id="cap-site">codepiler.in</div>
      ${groups}
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#cap-progress", { scaleX: 0, transformOrigin: "0 50%" }, { scaleX: 1, duration: ${duration}, ease: "none" }, 0);
    for (const c of ${JSON.stringify(timed.map(({ at, duration: d, last }, i) => ({ id: `#cap-${i}`, at, d, last })))}) {
      gsap.utils.toArray(c.id + " .w").forEach((word, i) => {
        const to = word.classList.contains("a") ? "#2563eb" : "#0f172a";
        tl.fromTo(word, { color: "#cbd5e1" }, { color: to, duration: 0.12, ease: "power1.out" }, c.at + i * 0.07);
      });
      if (!c.last) tl.fromTo(c.id + " .line", { opacity: 1, filter: "blur(0px)" }, { opacity: 0, filter: "blur(8px)", duration: ${FADE}, ease: "power2.in" }, c.at + c.d - ${FADE} - 0.03);
    }
    window.__timelines["captions"] = tl;
  </script>
</template>
`;
}

/** The recording, with a camera that moves from one part of the page to the next. */
function recordingHtml(shots, from, duration) {
    // the page's 1280×800 pixels are shown at 1.5×
    const pose = ({ left, top, zoom }) => ({
        scale: sec(zoom),
        x: sec(-left * 1.5 * zoom),
        y: sec(-top * 1.5 * zoom)
    });
    const [first, ...rest] = shots;
    const moves = rest
        .map(
            (s) =>
                `tl.to("#stage-cam", ${JSON.stringify({ ...pose(s.view), duration: 0.85, ease: "power2.inOut" })}, ${s.at});`
        )
        .join("\n    ");
    return `<template>
  <style>
    #root { position: absolute; inset: 0; background: #ffffff; }
    #stage-frame { position: absolute; left: 0; top: 0; width: 1920px; height: 1200px; overflow: hidden; }
    #stage-cam, #stage-footage { position: absolute; left: 0; top: 0; width: 1920px; height: 1200px; }
  </style>
  <div id="root" data-composition-id="stage" data-start="0" data-duration="${duration}" data-width="1920" data-height="1320">
    <div id="stage-frame" data-layout-allow-overflow>
      <div id="stage-cam">
        <video id="stage-footage" class="clip" src="assets/footage.mp4" data-start="0" data-duration="${duration}" data-media-start="${from}" data-track-index="0" muted playsinline></video>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.set("#stage-cam", ${JSON.stringify({ transformOrigin: "0 0", ...pose(first.view) })}, 0);
    ${moves}
    window.__timelines["stage"] = tl;
  </script>
</template>
`;
}

function indexHtml(duration) {
    const host = (id, track, kind) =>
        `<div id="${id}" data-composition-id="${id}" data-composition-src="compositions/${id}.html" data-start="0" data-duration="${duration}" data-track-index="${track}" data-track-kind="${kind}" data-width="1920" data-height="1320" style="z-index: ${track + 1}"></div>`;
    return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1320" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 1920px; height: 1320px; overflow: hidden; background: #ffffff; }
      #root { position: relative; width: 100%; height: 100%; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${duration}" data-width="1920" data-height="1320">
      ${host("stage", 0, "graphics")}
      ${host("captions", 1, "captions")}
    </div>
    <script>
      window.__timelines["main"] = gsap.timeline({ paused: true });
    </script>
  </body>
</html>
`;
}

/** How many presets of each kind the app has today, for the caption that says so. */
function countPresets() {
    const source = readFileSync("src/lib/prompt-presets.ts", "utf8");
    const [system, task] = source.split("export const TASK_PRESETS");
    const count = (text) => text.match(/^ {8}label: "/gm).length;
    return { system: count(system), task: count(task) };
}

async function recordedFilm() {
    const { default: film } = await import(`./films/${clip}.mjs`);
    const marks = JSON.parse(readFileSync(join(OUT, `${clip}.marks.json`), "utf8"));
    const from = sec(Math.max(0, film.from(marks)));
    const duration = sec(marks.stop.t - from);
    const shift = (at) => sec(Math.max(0, at(marks) - from));
    const presets = countPresets();
    return {
        duration,
        stage: recordingHtml(
            film.shots.map((s) => ({ ...s, at: shift(s.at) })),
            from,
            duration
        ),
        captions: film.captions.map((c) => ({ at: shift(c.at), text: c.text(marks, presets) })),
        footage: join(OUT, `${clip}.master.mp4`)
    };
}

if (flag === "--gif") {
    const gif = join(".github", "media", `${clip}.gif`);
    encodeGif(join(OUT, `${clip}-film.mp4`), gif, { width: 960, fps: 15, colors: 96, dither: 5 });
    console.log(`${gif} (${(statSync(gif).size / 1024 / 1024).toFixed(1)} MB)`);
} else {
    const film = clip === "terminal" ? await terminalFilm() : await recordedFilm();
    const dir = join(OUT, "films", clip);
    mkdirSync(join(dir, "compositions"), { recursive: true });
    mkdirSync(join(dir, "assets"), { recursive: true });
    copyFileSync(join(HERE, "films", "hero", "hyperframes.json"), join(dir, "hyperframes.json"));
    writeFileSync(join(dir, "meta.json"), JSON.stringify({ id: clip, name: clip }));
    if (film.footage) copyFileSync(film.footage, join(dir, "assets", "footage.mp4"));
    writeFileSync(join(dir, "compositions", "stage.html"), film.stage);
    writeFileSync(
        join(dir, "compositions", "captions.html"),
        captionsHtml(film.captions, film.duration)
    );
    writeFileSync(join(dir, "index.html"), indexHtml(film.duration));
    console.log(`${dir}: ${film.duration} s`);
    for (const c of film.captions) console.log(`  ${c.at.toFixed(2).padStart(6)}  ${c.text}`);
}
