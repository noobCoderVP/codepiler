// What the film's scenes share: the look, the ways text and numbers arrive, the caption strip
// and the camera over a recording.

export const sec = (n) => Number(n.toFixed(3));
export const escape = (text) =>
    text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Every word in its own box, so words can arrive one by one. `**text**` gets `accent`. */
export const words = (text, accent = "a") =>
    text
        .split("**")
        .flatMap((part, i) =>
            part
                .split(" ")
                .filter(Boolean)
                .map((w) => `<span class="w${i % 2 ? ` ${accent}` : ""}">${escape(w)}</span>`)
        )
        .join(" ");

/** Every letter in its own box, for a name or for typing. */
export const letters = (text) =>
    [...text].map((c) => `<span class="l">${c === " " ? "&nbsp;" : escape(c)}</span>`).join("");

export const LOOK = `
    @font-face { font-family: "Sora"; src: url("assets/sora.woff2") format("woff2"); font-weight: 100 800; }
    #root { position: absolute; inset: 0; overflow: hidden; background: #0b0f19; color: #f1f5f9; font-family: "Sora", sans-serif; }
    .fill { position: absolute; inset: 0; }
    .world { position: absolute; left: 0; top: 0; width: 2500px; height: 1400px; background-image: radial-gradient(#1d2942 2px, transparent 2.5px); background-size: 48px 48px; }
    .a { color: #60a5fa; }
    .cost { color: #fbbf24; }
    .dim { color: #a0aec0; }
    .w, .l { display: inline-block; }
    .logo { background: #ffffff; border-radius: 22%; }
    .head { font-weight: 800; font-size: 72px; line-height: 1.16; letter-spacing: -0.035em; }
    .mono { font-family: "JetBrains Mono", monospace; white-space: pre; font-variant-ligatures: none; }
    .odo { display: flex; justify-content: flex-end; height: 1.16em; line-height: 1.16em; overflow: hidden; font-weight: 800; }
    .odo-col { width: 0.65em; text-align: center; }
    .odo-col div { height: 1.16em; }
    .odo-comma { width: 0.28em; text-align: center; }
    #window { position: absolute; left: 0; top: 0; width: 1920px; height: 960px; }
    #stage { position: absolute; left: 0; top: 0; width: 1920px; height: 960px; overflow: hidden; background: #0b0f19; }
    #cam { position: absolute; left: 0; top: 0; width: 1536px; height: 960px; transform-origin: 0 0; }
    #cam video, #cam img { position: absolute; left: 0; top: 0; width: 1536px; height: 960px; }
    .ring { position: absolute; border: 3px solid #60a5fa; border-radius: 9px; box-shadow: 0 0 0 5px rgba(96, 165, 250, 0.25); }
    .ring.hot { border-color: #fbbf24; box-shadow: 0 0 0 5px rgba(251, 191, 36, 0.25); }
    .flood { position: absolute; left: ${1650 - 1900}px; top: ${800 - 1900}px; width: 3800px; height: 3800px; border-radius: 50%; background: #3b82f6; }
    #strip { position: absolute; left: 0; top: 960px; width: 1920px; height: 120px; background: #0b0f19; border-top: 2px solid #334155; }
    .cap { position: absolute; left: 0; top: 0; width: 1920px; height: 118px; }
    .cap div { text-align: center; font-weight: 800; font-size: 50px; line-height: 116px; letter-spacing: -0.03em; }
`;

/** Wraps a scene's parts in the file HyperFrames mounts. */
export function scene(id, duration, { css = "", body, script }) {
    return `<template>
  <style>${LOOK}${css}</style>
  <div id="root" data-composition-id="${id}" data-start="0" data-duration="${duration}" data-width="1920" data-height="1080">
${body}
  </div>
  <script>
    (() => {
      const tl = gsap.timeline({ paused: true });
${script}
      window.__timelines = window.__timelines || {};
      window.__timelines["${id}"] = tl;
    })();
  </script>
</template>
`;
}

/** One GSAP `fromTo`, as a line of a scene's script. */
export const move = (selector, from, to, at) =>
    `      tl.fromTo(${JSON.stringify(selector)}, ${JSON.stringify(from)}, ${JSON.stringify(to)}, ${sec(at)});`;

/** A block that slides up into place. */
export const enter = (selector, at) =>
    move(
        selector,
        { opacity: 0, y: 26 },
        { opacity: 1, y: 0, duration: 0.45, ease: "expo.out" },
        at
    );

/** Words that come into focus one after another, without moving. */
export const focus = (selector, at, stagger = 0.07) =>
    move(
        `${selector} .w`,
        { opacity: 0, filter: "blur(10px)" },
        { opacity: 1, filter: "blur(0px)", duration: 0.24, stagger, ease: "power2.out" },
        at
    );

/** Words that rise from behind their own baseline. */
export const rise = (selector, at, stagger = 0.06) =>
    move(
        `${selector} .w`,
        { y: "0.9em", opacity: 0, clipPath: "inset(0% 0% 100% 0%)" },
        {
            y: 0,
            opacity: 1,
            clipPath: "inset(-15% -10% -30% -10%)",
            duration: 0.55,
            stagger,
            ease: "expo.out"
        },
        at
    );

export const blurOut = (selector, at) =>
    `      tl.to(${JSON.stringify(selector)}, { opacity: 0, filter: "blur(10px)", duration: 0.2, ease: "power2.in" }, ${sec(at)});`;

/** The dotted ground behind the drawn scenes. It drifts at one speed through the whole film. */
export function world(start, duration) {
    const SPEED = 14;
    const from = -((start * SPEED) % 48);
    return {
        html: `    <div class="world" data-layout-ignore data-layout-allow-overflow></div>`,
        script: move(
            ".world",
            { x: sec(from), y: sec(from) },
            {
                x: sec(from - duration * SPEED),
                y: sec(from - duration * SPEED),
                duration,
                ease: "none"
            },
            0
        )
    };
}

/** A number whose digits roll to each new value. `rolls` is a list of { at, value }. */
export function odometer(id, rolls, duration = 0.45) {
    const digits = String(Math.max(...rolls.map((r) => r.value))).length;
    const strip = ["&nbsp;", ...Array(10).keys()].map((d) => `<div>${d}</div>`).join("");
    const columns = Array.from({ length: digits }, (_, i) => {
        const comma = i > 0 && (digits - i) % 3 === 0;
        return `${comma ? `<div id="${id}-comma-${i}" class="odo-comma" style="opacity:0">,</div>` : ""}<div class="odo-col"><div id="${id}-col-${i}" style="height:auto">${strip}</div></div>`;
    }).join("");
    const script = [];
    let last = Array(digits).fill(0);
    rolls.forEach(({ at, value }) => {
        const shown = String(value).padStart(digits, " ");
        const next = [...shown].map((c) => (c === " " ? 0 : Number(c) + 1));
        next.forEach((row, i) => {
            const y = (r) => sec((-100 * r) / 11);
            script.push(
                move(
                    `#${id}-col-${i}`,
                    { yPercent: y(last[i]) },
                    { yPercent: y(row), duration: sec(duration + i * 0.03), ease: "power3.out" },
                    at
                )
            );
            if (i > 0 && (digits - i) % 3 === 0) {
                script.push(
                    `      tl.set("#${id}-comma-${i}", { opacity: ${next[i - 1] ? 1 : 0} }, ${sec(at)});`
                );
            }
        });
        last = next;
    });
    return {
        html: `<div id="${id}" class="odo" data-layout-ignore data-layout-allow-overflow>${columns}</div>`,
        script: script.join("\n")
    };
}

/** Captions for the strip under a recording, each shown until the next one. */
export function captions(prefix, list, end) {
    const html = list
        .map(({ at, text }, i) => {
            const until = list[i + 1]?.at ?? end;
            return `      <div id="${prefix}-cap-${i}" class="clip cap" data-start="${sec(at)}" data-duration="${sec(until - at)}" data-track-index="2"><div id="${prefix}-cap-text-${i}">${words(text)}</div></div>`;
        })
        .join("\n");
    const script = list
        .map(({ at }, i) => (i % 2 ? rise : focus)(`#${prefix}-cap-text-${i}`, at, 0.05))
        .join("\n");
    return { html, script };
}

/** Outlines that point at a part of the page. Boxes are in the page's 1280×800 pixels. */
export function rings(prefix, list) {
    const html = list
        .map(
            ({ box, hot }, i) =>
                `        <div id="${prefix}-ring-${i}" class="ring${hot ? " hot" : ""}" style="left:${sec(box.x * 1.2)}px;top:${sec(box.y * 1.2)}px;width:${sec(box.width * 1.2)}px;height:${sec(box.height * 1.2)}px"></div>`
        )
        .join("\n");
    const script = list
        .flatMap(({ at, until }, i) => [
            move(
                `#${prefix}-ring-${i}`,
                { opacity: 0, scale: 1.35 },
                { opacity: 1, scale: 1, duration: 0.4, ease: "expo.out" },
                at
            ),
            `      tl.to("#${prefix}-ring-${i}", { opacity: 0, duration: 0.15 }, ${sec(until)});`
        ])
        .join("\n");
    return { html, script };
}

/**
 * Camera moves over a 1280×800 page shown in the 1920×960 stage. A view is the page's left
 * and top edges and a zoom; a page narrower than the stage is centred.
 */
export function camera(moves) {
    const place = ({ left, top, zoom }) => {
        const width = 1536 * zoom;
        const x = width <= 1920 ? (1920 - width) / 2 : Math.max(1920 - width, -left * 1.2 * zoom);
        return `{ x: ${sec(x)}, y: ${sec(-top * 1.2 * zoom)}, scale: ${zoom} }`;
    };
    return moves
        .map(({ at, view, cut }, i) =>
            i === 0 || cut
                ? `      tl.set("#cam", ${place(view)}, ${sec(at)});`
                : `      tl.to("#cam", { ...${place(view)}, duration: 0.8, ease: "expo.inOut" }, ${sec(at)});`
        )
        .join("\n");
}

/** Pieces of one recording, back to back: from which second, and where they go in the scene. */
export function footage(prefix, src, pieces) {
    return pieces
        .map(
            ({ at, from, length }, i) =>
                `        <video id="${prefix}-video-${i}" class="clip" src="assets/${src}" muted playsinline data-start="${sec(at)}" data-duration="${sec(length)}" data-media-start="${sec(from)}" data-track-index="0"></video>`
        )
        .join("\n");
}

/** The recording's clicks that the pieces show, in the scene's time. */
export function clicksIn(marks, pieces) {
    return Object.entries(marks)
        .filter(([name]) => name.startsWith("click"))
        .flatMap(([, { t }]) =>
            // the mark is taken once the button is up again
            pieces
                .filter((p) => t - 0.1 >= p.from && t - 0.1 < p.from + p.length)
                .map((p) => p.at + t - 0.1 - p.from)
        );
}
