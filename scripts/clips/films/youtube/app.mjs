// The scenes in the real app, and the comparison that follows the question.

import {
    blurOut,
    camera,
    captions,
    clicksIn,
    enter,
    focus,
    footage,
    move,
    odometer,
    rings,
    rise,
    scene,
    sec,
    words,
    world
} from "./shared.mjs";
import { MAP, PILE_TOKENS, STEPS } from "./measured.mjs";

const TOGGLE = { left: 0, top: 190, zoom: 1.75 };
const HEAVY = { left: 0, top: 410, zoom: 2.2 };
const TOTALS = { left: 0, top: 60, zoom: 1.62 };
const ROW = { left: 0, top: 380, zoom: 1.9 };
const DIALOG = { left: 68, top: 114, zoom: 1.4 };
// the question and Copy, without the toast, which names other companies' products
// the counts above the prompt, for the outlines
const TOKENS = { x: 354, y: 144, width: 122, height: 28 };
const FILES_AND_TOKENS = { x: 278, y: 144, width: 175, height: 28 };
const COPY = { left: 261, top: 290, zoom: 1.57 };

const number = (n) => n.toLocaleString("en-US");

/** How a stretch of the app arrives. */
const ARRIVE = {
    // the window stands up out of the product's name
    tilt: move(
        "#window",
        { opacity: 0, y: 420, scale: 0.8, rotationX: 38, transformPerspective: 1600 },
        { opacity: 1, y: 0, scale: 1, rotationX: 0, duration: 0.75, ease: "expo.out" },
        0
    ),
    whip: move(
        "#window",
        { x: 900, filter: "blur(22px)", opacity: 0.4 },
        { x: 0, filter: "blur(0px)", opacity: 1, duration: 0.4, ease: "expo.out" },
        0
    ),
    zoom: move(
        "#window",
        { scale: 1.12, filter: "blur(12px)" },
        { scale: 1, filter: "blur(0px)", duration: 0.4, ease: "expo.out" },
        0
    )
};

/** One stretch of the app recording, with captions under it. */
function appScene(
    id,
    { m, duration, pieces, caps, moves, arrive, point = [], extra = { html: "", script: "" } }
) {
    const strip = captions(id, caps, duration);
    const outlines = rings(id, point);
    return {
        clicks: clicksIn(m, pieces),
        html: scene(id, duration, {
            body: `    <div id="strip"></div>
    <div id="window"><div id="stage"><div id="cam" data-layout-allow-overflow>
${footage(id, "app.mp4", pieces)}
${outlines.html}
    </div></div></div>
    <div class="fill" style="top:960px">
${strip.html}
    </div>${extra.html}`,
            script: [
                camera(moves),
                ARRIVE[arrive],
                strip.script,
                outlines.script,
                extra.script
            ].join("\n")
        })
    };
}

export function size({ marks: { app: m }, duration }) {
    const before = m.allDone.tokens;
    const after = m.dropped.tokens;
    return appScene("size", {
        m,
        duration,
        pieces: [
            { at: 0, from: m.bysize.t - 0.2, length: 3.4 },
            { at: 3.4, from: m.click4.t - 2.2, length: sec(duration - 3.4) }
        ],
        caps: [
            { at: 0.1, text: "Sort your project **by size**" },
            {
                at: 2.9,
                text: `One file: **${Math.round((1 - after / before) * 100)}% of all the tokens**`
            },
            { at: 5.9, text: `One click: ${number(before)} → **${number(after)} tokens**` }
        ],
        moves: [
            { at: 0, view: TOGGLE },
            { at: 2.2, view: HEAVY },
            { at: 6.1, view: TOTALS }
        ],
        arrive: "tilt",
        point: [
            { at: 2.9, until: 5.7, hot: true, box: { x: 10, y: 462, width: 240, height: 45 } },
            { at: 7, until: 9.3, box: TOKENS }
        ]
    });
}

export function pick({ marks: { app: m }, duration }) {
    return appScene("pick", {
        m,
        duration,
        pieces: [
            { at: 0, from: m.click8.t - 1.4, length: 1.9 },
            { at: 1.9, from: m.click9.t - 0.4, length: 1.1 },
            { at: 3, from: m.click10.t - 0.6, length: 0.95 },
            { at: 3.95, from: m.click11.t - 0.25, length: 0.8 },
            { at: 4.75, from: m.click12.t - 0.45, length: sec(duration - 4.75) }
        ],
        caps: [
            { at: 0.1, text: "Pick the file **your question is about**" },
            { at: 2.7, text: "Add **what it imports**" },
            { at: 4.1, text: "And **what uses it**" },
            {
                at: 5.5,
                text: `**${m.added.files} files** instead of ${m.allDone.files}`
            }
        ],
        moves: [
            { at: 0, view: ROW },
            { at: 6, view: TOTALS }
        ],
        arrive: "whip",
        point: [
            { at: 2.65, until: 3.55, box: { x: 180, y: 571, width: 200, height: 28 } },
            { at: 4.3, until: 5.1, box: { x: 180, y: 599, width: 200, height: 28 } },
            { at: 6.9, until: 9.3, box: FILES_AND_TOKENS }
        ]
    });
}

export function ask({ marks: { app: m }, duration }) {
    return appScene("ask", {
        m,
        duration,
        pieces: [
            { at: 0, from: m.click14.t + 0.1, length: 1.3 },
            { at: 1.3, from: m.send.t - 0.3, length: sec(duration - 1.3) }
        ],
        caps: [{ at: 0.1, text: "Ask, copy, and paste it into **any AI**" }],
        moves: [{ at: 0, view: COPY }],
        arrive: "zoom",
        // Copy floods the frame, and the comparison appears out of it
        extra: {
            html: `\n    <div id="flood" class="flood" data-layout-ignore data-layout-allow-overflow></div>`,
            script: move(
                "#flood",
                { scale: 0 },
                { scale: 1, duration: 0.32, ease: "power3.in" },
                duration - 0.33
            )
        }
    });
}

export function bigger({ marks: { app: m }, duration }) {
    return appScene("bigger", {
        m,
        duration,
        pieces: [
            { at: 0, from: m.click18.t - 0.3, length: 1.2 },
            { at: 1.2, from: m.click19.t - 1, length: 2.3 },
            { at: 3.5, from: m.click21.t - 0.6, length: sec(duration - 3.5) }
        ],
        caps: [
            { at: 0.1, text: "Now ask about **the whole project**" },
            { at: 1.7, text: "Pick the task: **Create an architecture diagram**" },
            { at: 3.5, text: "Copy it, and paste it **into your AI**" }
        ],
        moves: [
            { at: 0, view: DIALOG },
            { at: 3.5, view: COPY, cut: true }
        ],
        arrive: "zoom",
        point: [{ at: 1.4, until: 2.2, box: { x: 846, y: 519, width: 222, height: 28 } }]
    });
}

/** The same question both ways, drawn to one scale. */
export function compare({ start, duration }) {
    const ground = world(start, duration);
    const agent = STEPS.reduce((sum, s) => sum + s.tokens, 0);
    const times = Math.floor(agent / PILE_TOKENS);
    const WIDTH = 1680;
    const px = (tokens) => sec((tokens / agent) * WIDTH);
    let left = 0;
    const parts = STEPS.map((s, i) => {
        const part = `<div id="part-${i}" class="part" style="left:${sec(left)}px;width:${sec(px(s.tokens) - 5)}px"></div>`;
        left += px(s.tokens);
        return part;
    }).join("");
    // CodePiler's bar again and again, to show how many fit in the agent's
    const ghosts = Array.from(
        { length: times - 1 },
        (_, i) =>
            `<div class="ghost" style="left:${sec((i + 1) * px(PILE_TOKENS))}px;width:${sec(px(PILE_TOKENS) - 5)}px"></div>`
    ).join("");
    const agentTotal = odometer("n-agent", [{ at: 0.1, value: agent }], 0.8);
    const pileTotal = odometer("n-pile", [{ at: 1.1, value: PILE_TOKENS }], 0.6);
    return {
        html: scene("compare", duration, {
            css: `
    #v-head { position: absolute; left: 120px; top: 110px; font-size: 96px; white-space: nowrap; }
    .row { position: absolute; left: 120px; width: ${WIDTH}px; }
    .row-name { font-size: 42px; font-weight: 700; line-height: 76px; }
    .row .odo { position: absolute; right: 0; top: 0; font-size: 66px; }
    .track { position: relative; margin-top: 18px; height: 130px; }
    .part, .ghost { position: absolute; top: 0; height: 130px; border-radius: 10px; transform-origin: 0 50%; }
    .part { background: #fbbf24; }
    .ghost { border: 4px dashed #3b82f6; background: rgba(59, 130, 246, 0.12); }
    #pile { position: absolute; left: 0; top: 0; height: 130px; width: ${sec(px(PILE_TOKENS) - 5)}px; border-radius: 10px; background: #3b82f6; transform-origin: 0 50%; }
    #v-note { position: absolute; left: 120px; top: 936px; font-size: 28px; line-height: 44px; }
    #ebb { position: absolute; inset: 0; background: #3b82f6; }`,
            body: `${ground.html}
    <div id="v-head" class="head"><span id="v-same">${words("Same answer.")}</span> <span id="v-six">${words(`**${times}× fewer tokens.**`)}</span></div>
    <div id="row-a" class="row" style="top:340px"><div class="row-name">AI agent on its own: ${STEPS.length} steps</div><div class="cost">${agentTotal.html}</div><div class="track">${parts}</div></div>
    <div id="row-b" class="row" style="top:640px"><div class="row-name">The same AI with CodePiler: 1 prompt</div><div class="a">${pileTotal.html}</div><div class="track"><div id="pile"></div>${ghosts}</div></div>
    <div id="v-note" class="dim">Tokens read in our test: same question and model, 3 runs each, every answer complete. Time was about the same.</div>
    <div id="ebb" data-layout-ignore></div>`,
            script: [
                ground.script,
                move("#ebb", { opacity: 1 }, { opacity: 0, duration: 0.35, ease: "power2.out" }, 0),
                move(
                    ".part",
                    { scaleX: 0 },
                    { scaleX: 1, duration: 0.16, stagger: 0.12, ease: "power1.out" },
                    0.1
                ),
                agentTotal.script,
                rise("#v-same", 0.6),
                enter("#row-b", 1),
                pileTotal.script,
                move(
                    "#pile",
                    { scaleX: 0 },
                    { scaleX: 1, duration: 0.4, ease: "back.out(1.5)" },
                    1.15
                ),
                move(
                    "#v-six .w",
                    { opacity: 0, scale: 1.7, filter: "blur(10px)" },
                    {
                        opacity: 1,
                        scale: 1,
                        filter: "blur(0px)",
                        duration: 0.35,
                        stagger: 0.1,
                        ease: "expo.out"
                    },
                    1.65
                ),
                move(
                    ".ghost",
                    { opacity: 0, scale: 0.7 },
                    { opacity: 1, scale: 1, duration: 0.35, stagger: 0.13, ease: "back.out(1.6)" },
                    1.75
                ),
                enter("#v-note", 2.6),
                blurOut("#v-head", duration - 0.22)
            ].join("\n")
        })
    };
}

/**
 * The music stays quiet: what the diagram costs each way, one dot for every 10,000 tokens. At the end
 * CodePiler's dots close to a line, which the diagram opens from.
 */
export function cost({ start, duration }) {
    const ground = world(start, duration);
    const PER_DOT = 10000;
    const COLUMNS = 44;
    const PITCH = 38;
    const dots = (tokens, name) =>
        Array.from(
            { length: Math.round(tokens / PER_DOT) },
            (_, i) =>
                `<div class="dot ${name}" style="left:${(i % COLUMNS) * PITCH}px;top:${Math.floor(i / COLUMNS) * PITCH}px"></div>`
        ).join("");
    const times = Math.round(MAP.agent.tokens / MAP.pile.tokens);
    const agentTotal = odometer("m-agent", [{ at: 2.3, value: MAP.agent.tokens }], 1.2);
    const pileTotal = odometer("m-pile", [{ at: 5.7, value: MAP.pile.tokens }], 0.7);
    const LEAVE = duration - 0.8;
    return {
        html: scene("cost", duration, {
            css: `
    #k-before, #k-after { position: absolute; left: 120px; top: 84px; white-space: nowrap; }
    #k-after { font-size: 88px; top: 74px; }
    .side { position: absolute; left: 120px; width: 1680px; }
    .side-name { font-size: 42px; font-weight: 700; line-height: 100px; }
    .side .odo { position: absolute; right: 0; top: 0; font-size: 86px; }
    .dots { position: absolute; left: 120px; width: 1680px; }
    .dot { position: absolute; width: 27px; height: 27px; border-radius: 50%; }
    .dot.agent { background: #fbbf24; }
    .dot.pile { background: #3b82f6; }
    #k-note { position: absolute; left: 120px; top: 936px; font-size: 28px; line-height: 44px; }
    #k-line { position: absolute; left: 190px; top: 537px; width: 1540px; height: 6px; background: #3b82f6; }`,
            body: `${ground.html}
    <div id="k-before" class="head">${words("The cost of **one architecture diagram**")}</div>
    <div id="k-after" class="head">${words(`Almost **${times}× fewer tokens**`)}</div>
    <div id="side-a" class="side" style="top:228px"><div class="side-name">AI agent on its own: ${MAP.agent.files} files opened</div><div class="cost">${agentTotal.html}</div></div>
    <div class="dots" style="top:346px">${dots(MAP.agent.tokens, "agent")}</div>
    <div id="side-b" class="side" style="top:700px"><div class="side-name">The same AI with CodePiler: 1 merged file</div><div class="a">${pileTotal.html}</div></div>
    <div class="dots" style="top:818px">${dots(MAP.pile.tokens, "pile")}</div>
    <div id="k-note" class="dim">1 dot = 10,000 tokens read. The same task on the same project, one run each. Waiting time cut.</div>
    <div id="k-line"></div>`,
            script: [
                ground.script,
                focus("#k-before", 0.05),
                enter("#side-a", 0.7),
                `      tl.fromTo(".dot.agent", { opacity: 0, scale: 0, y: -60 }, { opacity: 1, scale: 1, y: 0, duration: 0.35, ease: "back.out(1.6)", stagger: { amount: 2.2 } }, 1.5);`,
                agentTotal.script,
                enter("#side-b", 4.2),
                move(
                    ".dot.pile",
                    { opacity: 0, scale: 0 },
                    { opacity: 1, scale: 1, duration: 0.35, ease: "back.out(2)", stagger: 0.015 },
                    5.7
                ),
                pileTotal.script,
                enter("#k-note", 6.4),
                blurOut("#k-before", 7.4),
                move(
                    "#k-after .w",
                    { opacity: 0, scale: 1.7, filter: "blur(10px)" },
                    {
                        opacity: 1,
                        scale: 1,
                        filter: "blur(0px)",
                        duration: 0.35,
                        stagger: 0.11,
                        ease: "expo.out"
                    },
                    7.65
                ),
                // the agent's dots drain away, and the few that are left become the line
                `      tl.to(".dot.agent", { opacity: 0, y: 90, scale: 0.4, duration: 0.3, ease: "power2.in", stagger: { amount: 0.25, from: "end" } }, ${sec(LEAVE)});`,
                ...["#k-after", "#side-a", "#side-b", "#k-note"].map((s) => blurOut(s, LEAVE)),
                `      tl.to(".dot.pile", { x: (i) => i * ${sec(1540 / 32 - PITCH)} + 70, y: ${537 - 818 - 10}, scaleX: 1.9, scaleY: 0.22, duration: 0.55, ease: "power3.inOut" }, ${sec(LEAVE + 0.1)});`,
                move("#k-line", { opacity: 0 }, { opacity: 1, duration: 0.12 }, duration - 0.16)
            ].join("\n")
        })
    };
}
