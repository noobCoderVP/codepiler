// The page that came back.

import { camera, captions, clicksIn, footage, scene, sec } from "./shared.mjs";

const PAGE = { left: 0, top: 0, zoom: 1 };
const DIAGRAM = { left: 0, top: 100, zoom: 1.25 };
const PART = { left: 0, top: 300, zoom: 1.6 };
const PANEL = { left: 95, top: 170, zoom: 1.35 };
const READING = { left: 0, top: 45, zoom: 1.7 };

export function map({ marks: { map: m }, duration }) {
    const pieces = [
        { at: 0, from: m.click1.t - 3.1, length: 5.4 },
        { at: 5.4, from: m.click2.t - 0.9, length: 5.2 },
        { at: 10.6, from: m.click3.t - 0.5, length: sec(duration - 10.6) }
    ];
    const at = (mark, piece) => pieces[piece].at + mark.t - pieces[piece].from;
    const strip = captions(
        "m",
        [
            { at: 0.5, text: "Drawn by your AI, **from that one file**" },
            { at: at(m.click1, 0) - 0.1, text: "Click a part. **See what it touches.**" },
            { at: at(m.click2, 1) - 0.1, text: "Follow a flow, **step by step**" },
            { at: at(m.click3, 2) - 0.1, text: "Know **what to read first**" }
        ],
        duration
    );
    return {
        clicks: clicksIn(m, pieces),
        html: scene("map", duration, {
            css: `
    #m-line { position: absolute; left: 190px; top: 537px; width: 1540px; height: 6px; background: #3b82f6; }
    #m-window { position: absolute; inset: 0; }`,
            body: `    <div id="m-line"></div>
    <div id="m-window">
      <div id="strip"></div>
      <div id="stage"><div id="cam" data-layout-allow-overflow>
${footage("m", "map.mp4", pieces)}
      </div></div>
    </div>
    <div class="fill" style="top:960px">
${strip.html}
    </div>`,
            script: [
                `      tl.fromTo("#m-window", { clipPath: "inset(50% 10% 50% 10%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.7, ease: "expo.out" }, 0);`,
                camera([
                    { at: 0, view: PAGE },
                    { at: 1.7, view: DIAGRAM },
                    { at: at(m.click1, 0) - 0.05, view: PART },
                    { at: 5.4, view: DIAGRAM, cut: true },
                    { at: at(m.click2, 1) + 0.9, view: PANEL },
                    { at: 10.6, view: PAGE, cut: true },
                    { at: at(m.landed, 2) + 0.1, view: READING }
                ]),
                strip.script
            ].join("\n")
        })
    };
}
