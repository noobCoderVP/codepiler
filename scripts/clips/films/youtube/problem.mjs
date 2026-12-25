// The first act: an agent answering one question. The log and every number are one real run
// (see "What was measured" in plans/7-youtube.md).

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import {
    blurOut,
    enter,
    escape,
    focus,
    letters,
    move,
    odometer,
    rise,
    scene,
    sec,
    words,
    world
} from "./shared.mjs";
import { QUESTION, STEPS } from "./measured.mjs";

const SOURCE = join(".clips", "fixtures", "src-tree");
const DIG = 3.1;
const COUNT = 8.3;
const CHOSE = 14.3;
const COLUMNS = 17;

const number = (n) => n.toLocaleString("en-US");

function projectFiles(folder = SOURCE) {
    return readdirSync(folder, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? projectFiles(join(folder, e.name)) : [e.name]
    );
}

function firstLines(name) {
    const path = readdirSync(SOURCE, { recursive: true }).find((p) => p.endsWith(name));
    return readFileSync(join(SOURCE, path), "utf8")
        .replace(/\r/g, "")
        .split("\n")
        .filter((l) => l.trim() && !/^\s*(\/\/|\/?\*)/.test(l))
        .slice(0, 15)
        .join("\n");
}

export function problem({ start, duration }) {
    const ground = world(start, duration);
    const names = projectFiles().sort();
    // the calls appear with the voice: "Search. Open a file. Open another."
    const calls = STEPS.flatMap((s) => s.calls);
    const callAt = [5.45, 5.95, 6.6, 6.9, 7.12, 7.32, 7.5, 7.68];
    const opened = calls
        .map((c, i) => ({ ...c, at: callAt[i], row: i }))
        .filter((c) => c.does === "Open");

    // the project's own file names, sliding past above and below the hook
    const lanes = Array.from({ length: 6 }, (_, i) => names.slice(i * 17, i * 17 + 17).join("   "));
    const laneTop = [30, 130, 230, 730, 830, 930];

    const log = calls
        .map(
            (c, i) =>
                `<div id="call-${i}" class="call"><div id="call-bg-${i}" class="call-bg"></div><span class="dim">${c.does}</span> ${escape(c.what)}</div>`
        )
        .join("");
    const pages = opened
        .map(
            (c, i) =>
                `<div id="page-${i}" class="page" style="left:${i * 62}px;top:${i * 74}px"><div class="page-name mono">${c.what}</div><div class="mono page-code">${escape(firstLines(c.what))}</div><div id="scan-${i}" class="scan"></div></div>`
        )
        .join("");

    const BASE = 640;
    const highest = Math.max(...STEPS.map((s) => s.tokens));
    const heights = STEPS.map((s) => Math.round((s.tokens / highest) * 470));
    const grow = STEPS.map((_, i) => COUNT + 0.5 + i * 0.52);
    const bars = STEPS.map(
        (s, i) =>
            `<div class="bar-slot" style="left:${i * 170}px"><div id="bar-n-${i}" class="bar-n">${number(s.tokens)}</div><div id="bar-${i}" class="bar" style="height:${heights[i]}px"></div><div class="bar-step">Step ${i + 1}</div></div>`
    ).join("");
    let sum = 0;
    const total = odometer(
        "total",
        STEPS.map((s, i) => ({ at: grow[i], value: (sum += s.tokens) }))
    );

    const read = new Set(opened.map((c) => c.what));
    const tiles = names
        .map(
            (name, i) =>
                `<div class="tile${read.has(name) ? " read" : ""}" style="left:${(i % COLUMNS) * 101}px;top:${Math.floor(i / COLUMNS) * 62}px"></div>`
        )
        .join("");
    const collapse = duration - 1;

    return {
        ticks: callAt,
        steps: grow,
        html: scene("problem", duration, {
            css: `
    .lane { position: absolute; left: -500px; font-size: 34px; line-height: 60px; color: #22304a; }
    #hook-1, #hook-2 { position: absolute; left: 0; width: 1920px; text-align: center; font-size: 122px; }
    #hook-1 { top: 370px; }
    #hook-2 { top: 540px; }
    .label { position: absolute; left: 120px; top: 84px; white-space: nowrap; }
    #agent { position: absolute; left: 120px; top: 236px; width: 860px; height: 740px; border-radius: 20px; background: #111827; border: 2px solid #334155; }
    #ask { margin: 32px; padding: 24px 28px; height: 178px; border-radius: 14px; background: #1f2937; font-size: 29px; line-height: 43px; }
    .call { position: relative; margin: 0 32px; padding: 0 28px; font-family: "JetBrains Mono", monospace; font-size: 33px; line-height: 59px; }
    .call span { position: relative; }
    .call-bg { position: absolute; inset: 4px 0; border-radius: 8px; background: rgba(251, 191, 36, 0.28); transform-origin: 0 50%; }
    #pages { position: absolute; left: 1040px; top: 236px; width: 760px; height: 760px; }
    .page { position: absolute; width: 510px; height: 440px; border-radius: 16px; background: #182235; border: 3px solid #fbbf24; overflow: hidden; }
    .page-name { padding: 16px 22px; font-size: 27px; font-weight: 700; background: #1f2937; }
    .page-code { padding: 16px 22px; font-size: 17px; line-height: 25px; color: #a0aec0; }
    .scan { position: absolute; left: 0; top: 0; width: 100%; height: 56px; background: linear-gradient(rgba(251, 191, 36, 0), rgba(251, 191, 36, 0.45)); border-bottom: 3px solid #fbbf24; }
    #chart { position: absolute; left: 120px; top: 300px; width: 1020px; height: ${BASE + 60}px; }
    .bar-slot { position: absolute; bottom: 0; width: 140px; height: 100%; }
    .bar { position: absolute; left: 0; bottom: 60px; width: 140px; border-radius: 12px 12px 0 0; background: #fbbf24; transform-origin: 50% 100%; }
    .bar-n { position: absolute; left: -10px; top: 0; width: 160px; text-align: center; font-size: 30px; font-weight: 700; }
    .bar-step { position: absolute; left: 0; bottom: 4px; width: 140px; text-align: center; font-size: 28px; color: #a0aec0; }
    #total { position: absolute; right: 96px; top: 420px; font-size: 150px; }
    #total-label { position: absolute; right: 108px; top: 610px; width: 620px; text-align: right; font-size: 42px; line-height: 60px; }
    #chose-note { position: absolute; left: 124px; top: 192px; font-size: 42px; line-height: 60px; }
    #tiles { position: absolute; left: 106px; top: 290px; width: 1712px; height: 620px; }
    .tile { position: absolute; width: 93px; height: 54px; border-radius: 8px; background: #22304a; border: 2px solid #3b4d6b; }
    .tile.read { z-index: 1; background: #fbbf24; border: 4px solid #0b0f19; border-radius: 12px; }`,
            body: `${ground.html}
    <div id="hook" class="clip fill" data-start="0" data-duration="${DIG}" data-track-index="0">
      <div id="lanes" class="fill" data-layout-ignore data-layout-allow-overflow>${lanes.map((l, i) => `<div id="lane-${i}" class="lane mono" style="top:${laneTop[i]}px">${escape(l)}</div>`).join("")}</div>
      <div id="hook-1" class="head">Your AI agent isn't slow.</div>
      <div id="hook-2" class="head cost">${letters("It's lost.")}</div>
    </div>
    <div id="dig" class="clip fill" data-start="${DIG}" data-duration="${sec(COUNT - DIG)}" data-track-index="0">
      <div id="dig-head" class="head label">${words("It opens your code **file by file**", "cost")}</div>
      <div id="agent"><div id="ask">${QUESTION.split(" ")
          .map((w) => `<span class="w">${escape(w)}</span>`)
          .join(" ")}</div>${log}</div>
      <div id="pages" data-layout-allow-overflow data-layout-allow-overlap>${pages}</div>
    </div>
    <div id="count" class="clip fill" data-start="${COUNT}" data-duration="${sec(CHOSE - COUNT)}" data-track-index="0">
      <div id="count-head" class="head label">${words("Every step **re-reads everything so far**", "cost")}</div>
      <div id="chart">${bars}</div>
      <div class="cost">${total.html}</div>
      <div id="total-label">tokens read<br /><span class="dim">for one question</span></div>
    </div>
    <div id="chose" class="clip fill" data-start="${CHOSE}" data-duration="${sec(duration - CHOSE)}" data-track-index="0">
      <div id="chose-head" class="head label">${words("And you **never chose** what it read", "cost")}</div>
      <div id="chose-note" class="dim">${read.size} of ${names.length} files</div>
      <div id="tiles" data-layout-ignore data-layout-allow-overflow>${tiles}</div>
    </div>`,
            script: [
                ground.script,
                ...lanes.map((_, i) =>
                    move(
                        `#lane-${i}`,
                        { x: i % 2 ? -260 : 0 },
                        { x: i % 2 ? 0 : -260, duration: DIG, ease: "none" },
                        0
                    )
                ),
                // the letters wander in from different places before they find the line
                `      tl.fromTo("#hook-2 .l", { opacity: 0, filter: "blur(12px)", x: (i) => [-190, 120, -90, 210, -240, 160, -130, 250, -70, 180][i], y: (i) => [130, -170, 210, -110, 160, -220, 120, -140, 230, -90][i], rotation: (i) => [-50, 35, 60, -40, 25, -65, 45, -30, 55, -20][i] }, { opacity: 1, filter: "blur(0px)", x: 0, y: 0, rotation: 0, duration: 0.6, stagger: 0.02, ease: "expo.out" }, 1.95);`,
                rise("#dig-head", DIG),
                move(
                    "#agent",
                    { opacity: 0, y: 70, scale: 0.96 },
                    { opacity: 1, y: 0, scale: 1, duration: 0.6, ease: "expo.out" },
                    DIG
                ),
                move(
                    "#ask .w",
                    { opacity: 0 },
                    { opacity: 1, duration: 0.01, stagger: 0.075 },
                    DIG + 0.35
                ),
                ...calls.flatMap((_, i) => [
                    move(
                        `#call-${i}`,
                        { opacity: 0, x: -24 },
                        { opacity: 1, x: 0, duration: 0.25, ease: "expo.out" },
                        callAt[i]
                    ),
                    move(
                        `#call-bg-${i}`,
                        { scaleX: 0, opacity: 1 },
                        { scaleX: 1, duration: 0.22, ease: "power3.out" },
                        callAt[i]
                    ),
                    `      tl.to("#call-bg-${i}", { opacity: 0, duration: 0.3 }, ${sec(callAt[i] + 0.25)});`
                ]),
                // each file flies out of its line in the log, then gets read top to bottom
                ...opened.flatMap((c, i) => [
                    move(
                        `#page-${i}`,
                        {
                            opacity: 0,
                            x: -720 - i * 62,
                            y: 120 + c.row * 40 - i * 74,
                            scale: 0.12,
                            rotation: -8
                        },
                        {
                            opacity: 1,
                            x: 0,
                            y: 0,
                            scale: 1,
                            rotation: 0,
                            duration: 0.5,
                            ease: "expo.out"
                        },
                        c.at
                    ),
                    move(
                        `#scan-${i}`,
                        { y: 10 },
                        { y: 440, duration: 0.7, ease: "power1.inOut" },
                        c.at + 0.25
                    )
                ]),
                focus("#count-head", COUNT),
                ...STEPS.flatMap((_, i) => [
                    move(
                        `#bar-${i}`,
                        { scaleY: 0 },
                        { scaleY: 1, duration: 0.5, ease: "back.out(1.4)" },
                        grow[i]
                    ),
                    move(
                        `#bar-n-${i}`,
                        { opacity: 0, y: BASE - 60 },
                        { opacity: 1, y: BASE - 52 - heights[i], duration: 0.5, ease: "expo.out" },
                        grow[i]
                    ),
                    // the earlier steps light up again: they are being re-read
                    ...(i
                        ? [
                              `      tl.fromTo(${JSON.stringify(
                                  STEPS.slice(0, i)
                                      .map((_, k) => `#bar-${k}`)
                                      .join(", ")
                              )}, { backgroundColor: "#fff3c4" }, { backgroundColor: "#fbbf24", duration: 0.35, stagger: 0.03, immediateRender: false, ease: "power1.out" }, ${sec(grow[i])});`
                          ]
                        : [])
                ]),
                total.script,
                move("#total-label", { opacity: 0 }, { opacity: 1, duration: 0.3 }, COUNT + 0.6),
                rise("#chose-head", CHOSE + 0.1),
                enter("#chose-note", CHOSE + 0.5),
                `      tl.fromTo("#tiles .tile", { opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1, duration: 0.35, ease: "back.out(1.6)", stagger: { grid: [10, ${COLUMNS}], from: "center", amount: 0.6 } }, ${CHOSE + 0.1});`,
                `      tl.to("#tiles .tile:not(.read)", { opacity: 0.55, duration: 0.5 }, ${CHOSE + 1.5});`,
                `      tl.to("#tiles .read", { scale: 1.3, duration: 0.35, stagger: 0.2, ease: "back.out(2.5)" }, ${CHOSE + 1.6});`,
                // every file is pulled into one point, which the next scene opens from
                blurOut("#chose-head", collapse - 0.05),
                blurOut("#chose-note", collapse - 0.05),
                `      tl.to("#tiles .tile", { x: (i) => 808 - (i % ${COLUMNS}) * 101, y: (i) => 190 - Math.floor(i / ${COLUMNS}) * 62, scale: 0.1, rotation: (i) => (i % 2 ? 120 : -120), duration: 0.65, ease: "power3.in", stagger: { grid: [10, ${COLUMNS}], from: "edges", amount: 0.3 } }, ${sec(collapse)});`
            ].join("\n")
        })
    };
}

export function brand({ start, duration }) {
    const ground = world(start, duration);
    return {
        html: scene("brand", duration, {
            css: `
    #glow { position: absolute; left: 260px; top: -190px; width: 1400px; height: 1400px; border-radius: 50%; background: radial-gradient(circle, rgba(59, 130, 246, 0.42) 0%, rgba(59, 130, 246, 0.12) 38%, rgba(59, 130, 246, 0) 68%); }
    .wave { position: absolute; left: 560px; top: 107px; width: 800px; height: 800px; border-radius: 50%; border: 6px solid #60a5fa; }
    #b-mid { position: absolute; left: 0; top: 340px; width: 1920px; text-align: center; }
    #b-name { display: flex; justify-content: center; align-items: center; gap: 44px; font-weight: 800; font-size: 168px; line-height: 1.1; letter-spacing: -0.045em; }
    #b-name img { width: 200px; height: 200px; }
    #b-line { margin-top: 70px; }`,
            body: `${ground.html}
    <div id="glow" data-layout-ignore data-layout-allow-overflow></div>
    <div id="wave-1" class="wave" data-layout-ignore data-layout-allow-overflow></div><div id="wave-2" class="wave" data-layout-ignore data-layout-allow-overflow></div>
    <div id="b-mid"><div id="b-name"><img id="b-logo" class="logo" src="assets/logo.png" alt="" /><span id="b-word">${letters("CodePiler")}</span></div><div id="b-line" class="head">${words("Only the code that matters. **One prompt.**")}</div></div>`,
            script: [
                ground.script,
                move(
                    "#glow",
                    { scale: 0.1, opacity: 0 },
                    { scale: 1, opacity: 1, duration: 0.8, ease: "expo.out" },
                    0
                ),
                ...[1, 2].map((n) =>
                    move(
                        `#wave-${n}`,
                        { scale: 0, opacity: 0.9 },
                        { scale: 2.6, opacity: 0, duration: 1.1, ease: "power2.out" },
                        (n - 1) * 0.16
                    )
                ),
                move(
                    "#b-logo",
                    { scale: 0, rotation: -90 },
                    { scale: 1, rotation: 0, duration: 0.7, ease: "back.out(1.7)" },
                    0
                ),
                move(
                    "#b-word .l",
                    { opacity: 0, x: -60, filter: "blur(14px)" },
                    {
                        opacity: 1,
                        x: 0,
                        filter: "blur(0px)",
                        duration: 0.45,
                        stagger: 0.04,
                        ease: "expo.out"
                    },
                    0.2
                ),
                focus("#b-line", 2.1, 0.1)
            ].join("\n")
        })
    };
}
