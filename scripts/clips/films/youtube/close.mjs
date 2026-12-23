// Scenes 9 to 11: private, one command, and the end card.

import { readFileSync } from "node:fs";
import { enter, escape, scene, sec } from "./shared.mjs";

const COMMAND = "npx codepiler src -t architecture-map --copy";
const TERMINAL = 4.5;
const CARD = 10;
const TYPING = { at: 5, length: 1.3 };

export function close({ duration }) {
    // what the CLI printed for this project (see plans/7-youtube.md)
    const output = readFileSync(".clips/youtube/term.err", "utf8").trim();
    const chars = [...COMMAND].map((c) => `<span class="c">${escape(c)}</span>`).join("");

    return {
        html: scene("close", duration, {
            css: `
    #private, #terminal { background: #f6f8fc; }
    #c-shot { position: absolute; left: 860px; top: 130px; width: 1312px; height: 820px; border-radius: 18px; border: 2px solid #c3cddb; box-shadow: 0 16px 40px rgba(15, 23, 42, 0.12); }
    #c-private { position: absolute; left: 120px; top: 380px; }
    #c-sub { margin-top: 32px; width: 640px; font-size: 38px; line-height: 54px; color: #56657a; }
    #c-one { position: absolute; left: 120px; top: 150px; }
    #term { position: absolute; left: 120px; top: 330px; width: 1680px; height: 420px; border-radius: 20px; background: #0f172a; overflow: hidden; box-shadow: 0 24px 60px rgba(15, 23, 42, 0.28); }
    #term-bar { height: 72px; background: #1e293b; color: #cbd5e1; text-align: center; font-size: 32px; line-height: 72px; }
    #term-rows { padding: 70px 60px; font-size: 50px; line-height: 96px; color: #cbd5e1; }
    #term-rows .cmd { color: #ffffff; font-weight: 700; }
    #term-rows .prompt { color: #60a5fa; }
    #card { background: #ffffff; }
    #c-left { position: absolute; left: 120px; top: 270px; width: 860px; }
    #c-brand { display: flex; align-items: center; gap: 26px; font-weight: 900; font-size: 118px; letter-spacing: -0.035em; line-height: 1; }
    #c-brand img { width: 140px; height: 140px; }
    #c-try { margin-top: 64px; font-weight: 900; font-size: 72px; line-height: 1.2; letter-spacing: -0.025em; }
    #c-facts { margin-top: 34px; font-size: 38px; line-height: 54px; color: #56657a; }
    #c-map { position: absolute; left: 1060px; top: 270px; width: 740px; height: 463px; border-radius: 16px; border: 2px solid #c3cddb; box-shadow: 0 16px 40px rgba(15, 23, 42, 0.12); }`,
            body: `    <div id="private" class="clip fill" data-start="0" data-duration="${TERMINAL}" data-track-index="0">
      <img id="c-shot" src="assets/app-still.png" alt="" data-layout-allow-overflow />
      <div id="c-private"><div class="head">No upload.<br /><span class="a">No account.</span></div><div id="c-sub">CodePiler reads your files in your browser</div></div>
    </div>
    <div id="terminal" class="clip fill" data-start="${TERMINAL}" data-duration="${CARD - TERMINAL}" data-track-index="0">
      <div id="c-one" class="head">Or <span class="a">one command</span></div>
      <div id="term"><div id="term-bar">codepiler</div><div id="term-rows" class="mono">
<div class="cmd"><span class="prompt">$ </span>${chars}</div><div id="term-out">${escape(output)}</div></div></div>
    </div>
    <div id="card" class="clip fill" data-start="${CARD}" data-duration="${sec(duration - CARD)}" data-track-index="0">
      <div id="c-left">
        <div id="c-brand"><img src="assets/logo.png" alt="" /><span>CodePiler</span></div>
        <div id="c-try">Try it free:<br /><span class="a">codepiler.in</span></div>
        <div id="c-facts">Open source. In your browser or terminal.</div>
      </div>
      <img id="c-map" src="assets/map-still.png" alt="" />
    </div>`,
            script: [
                `      tl.fromTo("#c-shot", { x: 90 }, { x: 0, duration: 0.55, ease: "power3.out" }, 0);`,
                enter("#c-private", 0.05),
                enter("#c-one", TERMINAL),
                `      tl.fromTo("#term-rows .c", { opacity: 0 }, { opacity: 1, duration: 0.01, stagger: ${sec(TYPING.length / COMMAND.length)} }, ${TYPING.at});`,
                `      tl.fromTo("#term-out", { opacity: 0 }, { opacity: 1, duration: 0.01 }, ${sec(TYPING.at + TYPING.length + 0.5)});`,
                `      tl.fromTo("#c-map", { x: 60, opacity: 0 }, { x: 0, opacity: 1, duration: 0.5, ease: "power3.out" }, ${CARD});`,
                enter("#c-brand", CARD + 0.05),
                enter("#c-try", CARD + 3.2),
                enter("#c-facts", CARD + 1.5)
            ].join("\n")
        })
    };
}
