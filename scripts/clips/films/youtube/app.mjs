// Scenes 4 to 7: the real app, then the prompt leaving it.

import { readFileSync } from "node:fs";
import { camera, captions, clicksIn, enter, escape, footage, scene, sec } from "./shared.mjs";

const TREE = { left: 0, top: 316, zoom: 1.65 };
const SELECTION = { left: 0, top: 140, zoom: 1.212 };
const DIALOG = { left: 68, top: 114, zoom: 1.4 };
// the question and Copy, without the toast, which names other companies' products
const COPY = { left: 261, top: 290, zoom: 1.57 };
const WIDE = { left: 0, top: 0, zoom: 1 };

const number = (n) => n.toLocaleString("en-US");

export function app({ marks: { app: m }, duration }) {
    const pieces = [
        // open the project, select everything
        { at: 0, from: m.clear.t - 7.2, length: 7.2 },
        // one file and what it imports
        { at: 7.2, from: m.whole.t - 8.8, length: 8.8 },
        // everything again, the new task, copy
        { at: 16, from: m.whole.t + 0.45, length: 1.4 },
        { at: 17.4, from: m.preset.t - 0.75, length: 3.1 },
        { at: 20.5, from: m.copy.t - 0.1, length: 3.4 }
    ];
    const at = (mark, piece) => pieces[piece].at + mark.t - pieces[piece].from;
    const all = m.allDone;
    const few = m.added;
    const LEAVE = 23.9;

    const strip = captions(
        "a",
        [
            { at: 0.1, text: "See what every file costs **in tokens**" },
            {
                at: at(all, 0) + 0.4,
                text: `All ${all.files} files: **${number(all.tokens)} tokens**`
            },
            { at: 7.2, text: "Pick one file, then **add its imports**" },
            {
                at: at(few, 1),
                text: `Just the ${few.files} you need: **${number(few.tokens)} tokens**`
            },
            { at: 16, text: "New task: **Map the architecture**" },
            { at: 20.6, text: "Copy **one prompt**" }
        ],
        LEAVE
    );
    const prompt = readFileSync(".clips/youtube/prompt-head.txt", "utf8");

    return {
        clicks: clicksIn(m, pieces),
        html: scene("app", duration, {
            css: `
    #leave { background: #f6f8fc; }
    #a-sheet { position: absolute; left: 1080px; top: 130px; width: 700px; height: 820px; border: 2px solid #c3cddb; border-radius: 16px; background: #ffffff; overflow: hidden; box-shadow: 0 16px 40px rgba(15, 23, 42, 0.12); transform-origin: 50% 50%; }
    #a-sheet-text { padding: 34px; font-size: 19px; line-height: 30px; }
    #a-say { position: absolute; left: 120px; top: 400px; }
    #a-note { margin-top: 28px; font-size: 36px; color: #56657a; }`,
            body: `    <div id="shown" class="clip fill" data-start="0" data-duration="${LEAVE}" data-track-index="1">
      <div id="strip"></div>
    </div>
    <div id="stage"><div id="cam" data-layout-allow-overflow>
${footage("a", "app.mp4", pieces)}
    </div></div>
    <div class="fill" style="top:960px">
${strip.html}
    </div>
    <div id="leave" class="clip fill" data-start="${LEAVE}" data-duration="${sec(duration - LEAVE)}" data-track-index="3">
      <div id="a-say"><div class="head">Paste it into<br /><span class="a">any AI</span></div><div id="a-note">Waiting time cut</div></div>
      <div id="a-sheet" data-layout-allow-overflow><div id="a-sheet-text" class="mono" data-layout-ignore data-layout-allow-overflow>${escape(prompt)}</div></div>
    </div>`,
            script: [
                camera([
                    { at: 0, view: WIDE },
                    { at: at(m.all, 0) - 0.7, view: TREE },
                    { at: at(all, 0) - 0.1, view: SELECTION },
                    { at: 7.2, view: SELECTION, cut: true },
                    { at: 17.4, view: DIALOG, cut: true },
                    { at: 20.5, view: COPY, cut: true }
                ]),
                strip.script,
                enter("#a-say", LEAVE),
                `      tl.fromTo("#a-sheet", { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: 0.3, ease: "power3.out" }, ${LEAVE});`,
                `      tl.to("#a-say", { opacity: 0, duration: 0.2 }, ${sec(duration - 0.35)});`,
                `      tl.to("#a-sheet", { x: -470, y: 0, scaleX: 2.2, scaleY: 0.008, duration: 0.34, ease: "power2.in" }, ${sec(duration - 0.36)});`
            ].join("\n")
        })
    };
}
