// Who does what: CodePiler merges the code into one file, and the viewer's own AI draws the
// diagram from it.

import { blurOut, enter, focus, move, scene, sec, words, world } from "./shared.mjs";

const TILE = 24;
const MIDDLE = 540;
const FILES = { left: 120, width: 320 };
const PILE = { left: 600, width: 260, height: 340 };
const AI = { left: 1020, width: 240 };
const DIAGRAM = { left: 1420, width: 390, height: 244 };

const middle = ({ left, width }) => left + width / 2;

export function merge({ marks: { app: m }, start, duration }) {
    const ground = world(start, duration);
    const files = m.allDone.files;
    const columns = Math.ceil(Math.sqrt(files));
    const top = MIDDLE - (Math.ceil(files / columns) * TILE) / 2;
    const tiles = (name) =>
        Array.from(
            { length: files },
            (_, i) =>
                `<div class="${name}" style="left:${FILES.left + (i % columns) * TILE}px;top:${top + Math.floor(i / columns) * TILE}px"></div>`
        ).join("");
    // the merged file: a header line for each file, then its code
    const lines = Array.from(
        { length: 15 },
        (_, i) =>
            `<div class="line${i % 5 ? "" : " name"}" style="width:${i % 5 ? 90 + ((i * 67) % 110) : 150}px"></div>`
    ).join("");
    const arrow = (id, from, to) =>
        `<svg id="${id}" class="arrow" style="left:${from}px;top:${MIDDLE - 20}px" width="${to - from}" height="40" viewBox="0 0 ${to - from} 40" fill="none" stroke="#60a5fa" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20H${to - from - 6}M${to - from - 22} 5l16 15-16 15"/></svg>`;
    const label = (id, at, name, by) =>
        `<div id="${id}" class="label" style="left:${middle(at) - 250}px"><div>${name}</div><div class="dim">${by}</div></div>`;
    const show = (id, at) =>
        move(
            id,
            { clipPath: "inset(0% 100% 0% 0%)" },
            { clipPath: "inset(0% 0% 0% 0%)", duration: 0.4, ease: "power2.out" },
            at
        );
    return {
        ticks: [4.45, 5.6],
        html: scene("merge", duration, {
            css: `
    #g-one, #g-two { position: absolute; left: 0; top: 130px; width: 1920px; text-align: center; font-size: 80px; }
    .file, .gone { position: absolute; width: 19px; height: 19px; border-radius: 4px; }
    .file { background: #f1f5f9; }
    .gone { background: #1f2a3d; }
    .arrow { position: absolute; }
    #g-pile { position: absolute; left: ${PILE.left}px; top: ${MIDDLE - PILE.height / 2}px; width: ${PILE.width}px; height: ${PILE.height}px; padding: 25px 28px; border-radius: 18px; border: 4px solid #3b82f6; background: #111827; }
    .line { height: 9px; margin-bottom: 10.5px; border-radius: 5px; background: #475569; transform-origin: 0 50%; }
    .line.name { background: #60a5fa; }
    #g-ai { position: absolute; left: ${AI.left}px; top: ${MIDDLE - AI.width / 2}px; width: ${AI.width}px; height: ${AI.width}px; border-radius: 50%; border: 4px solid #f1f5f9; background: #111827; text-align: center; font-weight: 800; font-size: 96px; line-height: ${AI.width - 14}px; letter-spacing: -0.03em; }
    .wave { position: absolute; left: ${AI.left}px; top: ${MIDDLE - AI.width / 2}px; width: ${AI.width}px; height: ${AI.width}px; border-radius: 50%; border: 4px solid #60a5fa; }
    #g-sent { position: absolute; left: ${PILE.left + PILE.width / 2 - 26}px; top: ${MIDDLE - 34}px; width: 52px; height: 68px; border-radius: 8px; background: #3b82f6; }
    #g-diagram { position: absolute; left: ${DIAGRAM.left}px; top: ${MIDDLE - DIAGRAM.height / 2}px; width: ${DIAGRAM.width}px; height: ${DIAGRAM.height}px; border-radius: 14px; border: 3px solid #60a5fa; }
    .label { position: absolute; top: 756px; width: 500px; text-align: center; font-weight: 800; font-size: 42px; line-height: 56px; letter-spacing: -0.02em; }
    .label .dim { font-weight: 600; font-size: 32px; line-height: 46px; letter-spacing: 0; }`,
            body: `${ground.html}
    <div id="g-one" class="head">${words("CodePiler merges your code **into one file**")}</div>
    <div id="g-two" class="head">${words("Your AI reads it and **draws the diagram**")}</div>
    ${tiles("gone")}
    <div id="g-pile">${lines}</div>
    ${tiles("file")}
    ${arrow("g-arrow-1", 470, 570)}
    ${arrow("g-arrow-2", 885, 990)}
    ${arrow("g-arrow-3", 1290, 1395)}
    <div id="g-wave-0" class="wave"></div><div id="g-wave-1" class="wave"></div>
    <div id="g-sent"></div>
    <div id="g-ai">AI</div>
    <img id="g-diagram" src="assets/map-still.png" alt="" />
    ${label("g-files", FILES, `${files} files`, "your codebase")}
    ${label("g-file", PILE, "1 file", "made by CodePiler")}
    ${label("g-reader", AI, "Your AI", "the one you already use")}
    ${label("g-drawn", DIAGRAM, "The diagram", "drawn by your AI")}`,
            script: [
                ground.script,
                focus("#g-one", 0.1),
                `      tl.fromTo(".gone, .file", { opacity: 0, scale: 0 }, { opacity: 1, scale: 1, duration: 0.25, stagger: { amount: 0.3, grid: "auto", from: "center" } }, 0);`,
                enter("#g-files", 0.2),
                show("#g-arrow-1", 0.75),
                move(
                    "#g-pile",
                    { opacity: 0, scale: 0.7 },
                    { opacity: 1, scale: 1, duration: 0.45, ease: "back.out(1.5)" },
                    0.85
                ),
                // every file flies to its line in the merged file
                `      tl.to(".file", { x: (i) => ${PILE.left + 60} + (i * 37) % 120 - (${FILES.left} + (i % ${columns}) * ${TILE}), y: (i) => ${MIDDLE - PILE.height / 2 + 30} + Math.floor(i / ${files} * 15) * 19.5 - (${top} + Math.floor(i / ${columns}) * ${TILE}), scale: 0.5, duration: 0.55, ease: "power2.in", stagger: { amount: 1.2 } }, 1);`,
                `      tl.to(".file", { opacity: 0, duration: 0.12, stagger: { amount: 1.2 } }, 1.5);`,
                move(
                    ".line",
                    { scaleX: 0 },
                    { scaleX: 1, duration: 0.3, stagger: 0.08, ease: "power2.out" },
                    1.5
                ),
                enter("#g-file", 2.5),
                blurOut("#g-one", 3.45),
                focus("#g-two", 3.7),
                move(
                    "#g-ai",
                    { opacity: 0, scale: 0.6 },
                    { opacity: 1, scale: 1, duration: 0.45, ease: "back.out(1.6)" },
                    3.7
                ),
                enter("#g-reader", 3.8),
                show("#g-arrow-2", 4.05),
                move("#g-sent", { opacity: 0 }, { opacity: 1, duration: 0.1 }, 4.1),
                `      tl.to("#g-sent", { x: ${middle(AI) - middle(PILE)}, scale: 0.5, duration: 0.5, ease: "power2.inOut" }, 4.15);`,
                ...[0, 1].map((i) =>
                    move(
                        `#g-wave-${i}`,
                        { scale: 1, opacity: 0.9 },
                        { scale: 1.45, opacity: 0, duration: 0.8, ease: "power1.out" },
                        4.6 + i * 0.4
                    )
                ),
                `      tl.set(".wave", { opacity: 0 }, 0);`,
                show("#g-arrow-3", 5.25),
                move(
                    "#g-diagram",
                    { clipPath: "inset(0% 100% 0% 0%)" },
                    { clipPath: "inset(0% 0% 0% 0%)", duration: 0.8, ease: "power2.inOut" },
                    5.5
                ),
                enter("#g-drawn", 5.9),
                `      tl.to("#root > *:not(.world)", { opacity: 0, duration: 0.2, ease: "power2.in" }, ${sec(duration - 0.2)});`
            ].join("\n")
        })
    };
}
