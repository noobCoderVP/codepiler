// Scene 8: the page that came back.

import { camera, captions, clicksIn, footage, scene, sec } from "./shared.mjs";

const PAGE = { left: 0, top: 0, zoom: 1 };
const DIAGRAM = { left: 0, top: 100, zoom: 1.25 };
const PART = { left: 0, top: 300, zoom: 1.6 };
const PANEL = { left: 95, top: 170, zoom: 1.35 };
const READING = { left: 0, top: 45, zoom: 1.7 };

export function map({ marks: { map: m }, duration }) {
    const pieces = [
        { at: 0, from: m.part.t - 5.3, length: 5.3 },
        { at: 5.3, from: m.part.t, length: 5.9 },
        { at: 11.2, from: m.flow.t, length: 5.3 },
        { at: 16.5, from: m.start.t + 0.2, length: sec(duration - 16.5) }
    ];
    const at = (mark, piece) => pieces[piece].at + mark.t - pieces[piece].from;
    const strip = captions(
        "m",
        [
            { at: 0.5, text: "One page back: **your code as a map**" },
            { at: at(m.click1, 1) - 0.1, text: "Click a part. **See what it touches.**" },
            { at: at(m.click2, 2) - 0.1, text: "Follow a flow, **step by step**" },
            { at: at(m.click3, 3) - 0.1, text: "Know **what to read first**" }
        ],
        duration
    );
    return {
        clicks: clicksIn(m, pieces),
        html: scene("map", duration, {
            css: `
    #root { background: #f6f8fc; }
    #m-line { position: absolute; left: 190px; top: 537px; width: 1540px; height: 6px; background: #2563eb; }`,
            body: `    <div id="m-line"></div>
    <div id="window" class="fill">
      <div id="strip"></div>
      <div id="stage"><div id="cam" data-layout-allow-overflow>
${footage("m", "map.mp4", pieces)}
      </div></div>
    </div>
    <div class="fill" style="top:960px">
${strip.html}
    </div>`,
            script: [
                `      tl.fromTo("#window", { clipPath: "inset(50% 10% 50% 10%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.55, ease: "power3.inOut" }, 0);`,
                camera([
                    { at: 0, view: PAGE },
                    { at: 2.2, view: DIAGRAM },
                    { at: at(m.click1, 1) - 0.1, view: PART },
                    { at: at(m.click1, 1) + 2.6, view: PANEL },
                    { at: at(m.flow, 2) - 0.35, view: DIAGRAM },
                    { at: at(m.click2, 2) + 0.7, view: PANEL },
                    { at: at(m.start, 3) - 0.3, view: PAGE },
                    { at: at(m.landed, 3) + 0.1, view: READING }
                ]),
                strip.script
            ].join("\n")
        })
    };
}
