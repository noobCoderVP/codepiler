// The last scene: what it costs and where the code stays, then the end card with both ways to
// start. YouTube's end screen covers the diagram.

import { blurOut, enter, focus, letters, move, rise, scene, sec, words, world } from "./shared.mjs";

const CARD = 5.4;
const COMMAND = "npx codepiler";

export function close({ start, duration }) {
    const ground = world(start, duration);
    const type = (selector, at, each) =>
        move(selector, { opacity: 0 }, { opacity: 1, duration: 0.01, stagger: each }, at);
    const pop = (selector, at) =>
        move(
            selector,
            { scale: 0.7, opacity: 0 },
            { scale: 1, opacity: 1, duration: 0.5, ease: "back.out(1.6)" },
            at
        );
    return {
        html: scene("close", duration, {
            css: `
    #facts .head { position: absolute; left: 0; width: 1920px; text-align: center; font-size: 108px; }
    #f-line { position: absolute; left: 260px; top: 806px; width: 1400px; height: 10px; border-radius: 5px; background: #3b82f6; transform-origin: 0 50%; }
    #c-glow { position: absolute; left: -300px; top: -160px; width: 1400px; height: 1400px; border-radius: 50%; background: radial-gradient(circle, rgba(59, 130, 246, 0.3) 0%, rgba(59, 130, 246, 0.08) 40%, rgba(59, 130, 246, 0) 68%); }
    #c-brand { position: absolute; left: 120px; top: 96px; display: flex; align-items: center; gap: 26px; font-weight: 800; font-size: 96px; letter-spacing: -0.045em; line-height: 1.1; }
    #c-brand img { width: 124px; height: 124px; }
    .way { position: absolute; left: 120px; width: 860px; }
    .way-name { font-weight: 700; font-size: 38px; line-height: 52px; }
    .go { display: flex; align-items: center; margin-top: 14px; width: 860px; height: 140px; padding: 0 44px; border-radius: 24px; }
    #c-url { background: #3b82f6; color: #ffffff; font-weight: 800; font-size: 86px; letter-spacing: -0.035em; padding-bottom: 8px; }
    #c-npx { border: 4px solid #60a5fa; background: #020617; font-weight: 700; font-size: 72px; }
    #c-npx .a { margin-right: 36px; }
    #c-caret { margin-left: 10px; width: 34px; height: 76px; background: #60a5fa; }
    #c-safe { position: absolute; left: 120px; top: 872px; display: flex; align-items: center; gap: 24px; font-weight: 700; font-size: 44px; line-height: 64px; letter-spacing: -0.02em; }
    #c-map { position: absolute; left: 1080px; top: 320px; width: 740px; height: 463px; border-radius: 16px; border: 2px solid #475569; }`,
            body: `${ground.html}
    <div id="facts" class="clip fill" data-start="0" data-duration="${CARD}" data-track-index="0">
      <div class="head" style="top:250px"><span id="fact-0">${words("Free.")}</span> <span id="fact-1">${words("Open source.")}</span></div>
      <div id="fact-2" class="head" style="top:450px">${words("Runs in your browser.")}</div>
      <div id="fact-3" class="head" style="top:650px">${words("**Never uploads your code.**")}</div>
      <div id="f-line"></div>
    </div>
    <div id="card" class="clip fill" data-start="${CARD}" data-duration="${sec(duration - CARD)}" data-track-index="0">
      <div id="c-glow" data-layout-ignore data-layout-allow-overflow></div>
      <div id="c-brand"><img id="c-logo" class="logo" src="assets/logo.png" alt="" /><span id="c-word">${letters("CodePiler")}</span></div>
      <div id="c-web" class="way" style="top:290px"><div class="way-name">In your browser</div><div id="c-url" class="go">${letters("codepiler.in")}</div></div>
      <div id="c-term" class="way" style="top:556px"><div class="way-name">Or in your terminal</div><div id="c-npx" class="go mono"><span class="a">$</span><span id="c-command">${letters(COMMAND)}</span><div id="c-caret"></div></div></div>
      <div id="c-safe"><svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#60a5fa" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5 4 5.5v6c0 5 3.4 8.6 8 10 4.6-1.4 8-5 8-10v-6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/></svg><span>Runs on your computer. Never uploads your code.</span></div>
      <img id="c-map" src="assets/map-still.png" alt="" />
    </div>`,
            script: [
                ground.script,
                focus("#fact-0", 0.5),
                focus("#fact-1", 1.1),
                rise("#fact-2", 2.3),
                focus("#fact-3", 3.6, 0.1),
                move("#f-line", { scaleX: 0 }, { scaleX: 1, duration: 0.5, ease: "expo.out" }, 4.1),
                blurOut("#facts", CARD - 0.2),
                move("#c-glow", { opacity: 0 }, { opacity: 1, duration: 0.6 }, CARD),
                move(
                    "#c-logo",
                    { scale: 0, rotation: -90 },
                    { scale: 1, rotation: 0, duration: 0.6, ease: "back.out(1.7)" },
                    CARD
                ),
                move(
                    "#c-word .l",
                    { opacity: 0, x: -40, filter: "blur(10px)" },
                    {
                        opacity: 1,
                        x: 0,
                        filter: "blur(0px)",
                        duration: 0.4,
                        stagger: 0.03,
                        ease: "expo.out"
                    },
                    CARD + 0.1
                ),
                enter("#c-web .way-name", CARD + 0.45),
                pop("#c-url", CARD + 0.6),
                type("#c-url .l", CARD + 0.8, 0.06),
                // the terminal arrives when the voice gets to it, and the command types itself
                enter("#c-term .way-name", 7.7),
                pop("#c-npx", 7.85),
                type("#c-command .l", 8.75, 0.09),
                // the caret waits for the first letter at the left, then follows the typing
                `      tl.fromTo("#c-caret", { x: () => -document.querySelector("#c-command").offsetWidth }, { x: 0, duration: ${sec(COMMAND.length * 0.09)}, ease: "steps(${COMMAND.length}, true)" }, 8.75);`,
                `      tl.fromTo("#c-npx", { boxShadow: "0 0 0 0px rgba(96, 165, 250, 0.55)" }, { boxShadow: "0 0 0 26px rgba(96, 165, 250, 0)", duration: 0.8, ease: "power2.out", immediateRender: false }, 10);`,
                ...[10.6, 11.4].flatMap((at) => [
                    `      tl.set("#c-caret", { opacity: 0 }, ${at});`,
                    `      tl.set("#c-caret", { opacity: 1 }, ${at + 0.4});`
                ]),
                enter("#c-safe", 10.1),
                move(
                    "#c-map",
                    { x: 260, opacity: 0, rotationY: -40, transformPerspective: 1400 },
                    { x: 0, opacity: 1, rotationY: 0, duration: 0.9, ease: "expo.out" },
                    CARD + 0.15
                )
            ].join("\n")
        })
    };
}
