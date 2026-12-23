// What the film's scenes share: the look, the caption strip and the camera over a recording.

export const sec = (n) => Number(n.toFixed(3));
export const escape = (text) =>
    text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** `**text**` gets the accent colour. */
export const rich = (text) => escape(text).replace(/\*\*(.+?)\*\*/g, '<span class="a">$1</span>');

export const LOOK = `
    #root { position: absolute; inset: 0; overflow: hidden; background: #ffffff; color: #0f172a; font-family: "Inter", sans-serif; }
    .fill { position: absolute; inset: 0; }
    .a { color: #2563eb; }
    .head { font-weight: 900; font-size: 92px; line-height: 1.08; letter-spacing: -0.03em; }
    .mono { font-family: "JetBrains Mono", monospace; white-space: pre; font-variant-ligatures: none; }
    #stage { position: absolute; left: 0; top: 0; width: 1920px; height: 960px; overflow: hidden; background: #e8f0ff; }
    #cam { position: absolute; left: 0; top: 0; width: 1536px; height: 960px; transform-origin: 0 0; }
    #cam video, #cam img { position: absolute; left: 0; top: 0; width: 1536px; height: 960px; }
    #strip { position: absolute; left: 0; top: 960px; width: 1920px; height: 120px; background: #ffffff; border-top: 2px solid #dbe2eb; }
    .cap { position: absolute; left: 0; top: 0; width: 1920px; height: 118px; }
    .cap div { text-align: center; font-weight: 900; font-size: 56px; line-height: 116px; letter-spacing: -0.02em; }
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

/** Text that arrives quickly, then stays still while it's read. */
export const enter = (selector, at) =>
    `      tl.fromTo("${selector}", { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.3, ease: "power3.out" }, ${sec(at)});`;

/** Captions for the strip under a recording, each shown until the next one. */
export function captions(prefix, list, end) {
    const html = list
        .map(({ at, text }, i) => {
            const until = list[i + 1]?.at ?? end;
            return `      <div id="${prefix}-cap-${i}" class="clip cap" data-start="${sec(at)}" data-duration="${sec(until - at)}" data-track-index="2"><div id="${prefix}-cap-text-${i}">${rich(text)}</div></div>`;
        })
        .join("\n");
    const script = list.map(({ at }, i) => enter(`#${prefix}-cap-text-${i}`, at)).join("\n");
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
                : `      tl.to("#cam", { ...${place(view)}, duration: 0.7, ease: "power2.inOut" }, ${sec(at)});`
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
