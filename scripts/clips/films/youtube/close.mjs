// The last scene: three facts, then the end card. YouTube's end screen covers the map.

import { blurOut, enter, focus, letters, move, rise, scene, sec, words, world } from "./shared.mjs";

const CARD = 3.5;

export function close({ start, duration }) {
    const ground = world(start, duration);
    const facts = ["Free.", "Open source.", "**Never uploads your code.**"];
    return {
        html: scene("close", duration, {
            css: `
    #facts .head { position: absolute; left: 0; width: 1920px; text-align: center; font-size: 108px; }
    #f-line { position: absolute; left: 260px; top: 806px; width: 1400px; height: 10px; border-radius: 5px; background: #3b82f6; transform-origin: 0 50%; }
    #c-glow { position: absolute; left: -300px; top: -160px; width: 1400px; height: 1400px; border-radius: 50%; background: radial-gradient(circle, rgba(59, 130, 246, 0.3) 0%, rgba(59, 130, 246, 0.08) 40%, rgba(59, 130, 246, 0) 68%); }
    #c-left { position: absolute; left: 120px; top: 270px; width: 880px; }
    #c-brand { display: flex; align-items: center; gap: 28px; font-weight: 800; font-size: 104px; letter-spacing: -0.045em; line-height: 1.1; }
    #c-brand img { width: 136px; height: 136px; }
    #c-try { margin-top: 60px; font-weight: 800; font-size: 54px; line-height: 1.2; letter-spacing: -0.03em; }
    #c-url { display: inline-block; margin-top: 18px; padding: 16px 38px 22px; border-radius: 20px; background: #3b82f6; color: #ffffff; font-weight: 800; font-size: 76px; line-height: 1.15; letter-spacing: -0.035em; }
    #c-facts { margin-top: 36px; font-size: 34px; line-height: 54px; }
    #c-map { position: absolute; left: 1060px; top: 270px; width: 740px; height: 463px; border-radius: 16px; border: 2px solid #475569; }`,
            body: `${ground.html}
    <div id="facts" class="clip fill" data-start="0" data-duration="${CARD}" data-track-index="0">
${facts.map((f, i) => `      <div id="fact-${i}" class="head" style="top:${250 + i * 200}px">${words(f)}</div>`).join("\n")}
      <div id="f-line"></div>
    </div>
    <div id="card" class="clip fill" data-start="${CARD}" data-duration="${sec(duration - CARD)}" data-track-index="0">
      <div id="c-glow" data-layout-ignore data-layout-allow-overflow></div>
      <div id="c-left">
        <div id="c-brand"><img id="c-logo" class="logo" src="assets/logo.png" alt="" /><span id="c-word">${letters("CodePiler")}</span></div>
        <div id="c-try">${words("Try it free")}</div>
        <div id="c-url">${letters("codepiler.in")}</div>
        <div id="c-facts" class="dim">In your browser, or: npx codepiler</div>
      </div>
      <img id="c-map" src="assets/map-still.png" alt="" />
    </div>`,
            script: [
                ground.script,
                focus("#fact-0", 0.3),
                rise("#fact-1", 0.9),
                focus("#fact-2", 2, 0.1),
                move("#f-line", { scaleX: 0 }, { scaleX: 1, duration: 0.5, ease: "expo.out" }, 2.5),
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
                focus("#c-try", CARD + 0.1),
                move(
                    "#c-url",
                    { scale: 0.7, opacity: 0 },
                    { scale: 1, opacity: 1, duration: 0.5, ease: "back.out(1.6)" },
                    CARD + 0.35
                ),
                move(
                    "#c-url .l",
                    { opacity: 0 },
                    { opacity: 1, duration: 0.01, stagger: 0.06 },
                    CARD + 0.55
                ),
                enter("#c-facts", CARD + 1.6),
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
