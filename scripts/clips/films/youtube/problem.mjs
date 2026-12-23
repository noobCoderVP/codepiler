// Scenes 1 to 3: files opened one by one, one of them missed, then all of them as one prompt.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { enter, escape, scene, sec } from "./shared.mjs";

const SOURCE = join(".clips", "fixtures", "src-tree", "src", "lib");
// real files of this project, in the order the film opens them
const NAMES = [
    "repo-loader.ts read-files.ts read-zip.ts read-github.ts pre-filter.ts build-tree.ts filter-tree.ts tabs.ts",
    "gitignore-filter.ts read-drop.ts token-count.ts token-utils.ts token-worker.ts count-text.ts models.ts paths.ts",
    "search.ts search-core.ts search-worker.ts fuzzy.ts line-range.ts concurrency.ts languages.ts docs.ts",
    "workspace-db.ts saved-layout.ts saved-fields.ts detect-secrets.ts prompt-tokens.ts prompt-links.ts file-names.ts seo.ts"
].flatMap((row) => row.split(" "));
const MISSED = NAMES.indexOf("concurrency.ts");

const W = 300;
const H = 176;
const GAP = 28;
const COLUMNS = 8;

/** Each file's name and its first lines of real code. */
export function cards() {
    return NAMES.map((name) => {
        const code = readFileSync(join(SOURCE, name), "utf8").replace(/\r/g, "").split("\n");
        return {
            name,
            lines: code.filter((l) => l.trim() && !/^\s*(\/\/|\/?\*)/.test(l)).slice(0, 6)
        };
    });
}

export function problem({ duration, cards }) {
    const files = cards();
    const x = (i) => (i % COLUMNS) * (W + GAP);
    const y = (i) => Math.floor(i / COLUMNS) * (H + GAP);
    // one by one while the camera follows the first row, then faster as it pulls back
    const opens = files.map((_, i) => (i < 7 ? 0.45 + i * 0.78 : 6.3 + (i - 7) * 0.13));

    const html = files
        .map(
            (
                { name, lines },
                i
            ) => `        <div id="card-${i}" class="card" style="left:${x(i)}px;top:${y(i)}px">
          <div class="shut"></div>
${i === MISSED ? "" : `          <div class="open"><div class="mono code">${escape(lines.join("\n"))}</div></div>\n`}          <div class="name mono">${name}</div>
        </div>`
        )
        .join("\n");

    const near = (i) => `{ x: ${sec(960 - 2.05 * (x(i) + W / 2))}, y: 400, scale: 2.05 }`;
    const script = [
        `      tl.set("#world", ${near(0)}, 0);`,
        ...files
            .slice(1, 7)
            .map(
                (_, k) =>
                    `      tl.to("#world", { ...${near(k + 1)}, duration: 0.45, ease: "power2.inOut" }, ${sec(opens[k + 1] - 0.4)});`
            ),
        ...files.map((_, i) =>
            i === MISSED
                ? ""
                : `      tl.fromTo("#card-${i} .open", { clipPath: "inset(0% 0% 100% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.28, ease: "power2.out" }, ${sec(opens[i])});`
        ),
        `      tl.to("#world", { x: 120, y: 350, scale: 0.646, duration: 1.1, ease: "power2.inOut" }, 5.9);`,
        enter("#p-head-2a", 6.1),
        enter("#p-head-2b", 9.3),
        `      tl.fromTo("#ring", { opacity: 0, scale: 1.25 }, { opacity: 1, scale: 1, duration: 0.35, ease: "power3.out" }, 9.6);`,
        // everything slides into one sheet, on the music's lift
        ...files.map(
            (_, i) =>
                `      tl.to("#card-${i}", { x: ${1900 - x(i)}, y: ${180 - y(i)}, scale: 0.35, opacity: 0, duration: 0.55, ease: "power2.in" }, ${sec(11.05 + (i % COLUMNS) * 0.02)});`
        ),
        `      tl.to("#ring", { opacity: 0, duration: 0.15 }, 11.0);`,
        `      tl.fromTo("#sheet", { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.4, ease: "power3.out" }, 11.62);`,
        `      tl.fromTo("#sheet-text", { y: 0 }, { y: -560, duration: 5.6, ease: "none" }, 12.0);`,
        enter("#brand", 12.25),
        enter("#p-head-3", 13.9),
        `      tl.to("#p-left", { opacity: 0, duration: 0.25 }, 17.45);`,
        `      tl.to("#sheet", { x: -388, y: -60, scale: 1.7, duration: 0.55, ease: "power2.in" }, 17.42);`
    ].join("\n");

    const sheet = files
        .slice(0, 9)
        .map(
            ({ name, lines }) =>
                `<span class="a">===== FILE: codepiler/src/lib/${name} =====</span>\n${escape(lines.join("\n"))}\n`
        )
        .join("\n");

    return {
        html: scene("problem", duration, {
            css: `
    #p-ground { background: #f6f8fc; }
    #world { position: absolute; left: 0; top: 0; width: ${COLUMNS * (W + GAP) - GAP}px; height: ${4 * (H + GAP) - GAP}px; transform-origin: 0 0; }
    .card { position: absolute; width: ${W}px; height: ${H}px; }
    .card .shut, .card .open { position: absolute; inset: 0; border-radius: 12px; }
    .card .shut { background: #dbe2eb; }
    .card .open { background: #ffffff; border: 2px solid #2563eb; overflow: hidden; }
    .card .name { position: absolute; left: 16px; top: 12px; font-size: 19px; font-weight: 700; color: #0f172a; }
    .card .code { position: absolute; left: 16px; top: 48px; width: 266px; overflow: hidden; font-size: 13px; line-height: 19px; color: #56657a; }
    #ring { position: absolute; left: ${x(MISSED) - 14}px; top: ${y(MISSED) - 14}px; width: ${W + 28}px; height: ${H + 28}px; border: 9px solid #f59e0b; border-radius: 22px; }
    #p-top { position: absolute; left: 0; top: 0; width: 1920px; height: 270px; background: #f6f8fc; }
    #p-top .head { position: absolute; left: 120px; top: 100px; white-space: nowrap; }
    #sheet { position: absolute; left: 1080px; top: 150px; width: 700px; height: 780px; border: 2px solid #c3cddb; border-radius: 16px; background: #ffffff; overflow: hidden; box-shadow: 0 16px 40px rgba(15, 23, 42, 0.12); }
    #sheet-text { padding: 34px; font-size: 19px; line-height: 30px; color: #0f172a; }
    #p-left { position: absolute; left: 120px; top: 330px; width: 900px; }
    #brand { display: flex; align-items: center; gap: 28px; font-weight: 900; font-size: 128px; letter-spacing: -0.035em; line-height: 1; }
    #brand img { width: 150px; height: 150px; }
    #p-head-3 { margin-top: 56px; }`,
            body: `    <div id="p-ground" class="fill"></div>
    <div id="cards" class="clip fill" data-start="0" data-duration="11.9" data-track-index="0">
      <div id="world" data-layout-ignore data-layout-allow-overflow>
${html}
        <div id="ring"></div>
      </div>
      <div id="p-top">
      </div>
    </div>
    <div id="one" class="clip fill" data-start="0" data-duration="6" data-track-index="1"><div id="p-top-1" class="fill"><div id="p-head-1" class="head" style="position:absolute;left:120px;top:100px">AI reads your code <span class="a">file by file</span></div></div></div>
    <div id="two" class="clip fill" data-start="6" data-duration="5.1" data-track-index="1"><div class="head" style="position:absolute;left:120px;top:106px;font-size:80px;white-space:nowrap"><span id="p-head-2a" style="display:inline-block">More calls. More waiting.</span> <span id="p-head-2b" class="a" style="display:inline-block">One file missed.</span></div></div>
    <div id="three" class="clip fill" data-start="11.55" data-duration="${sec(duration - 11.55)}" data-track-index="1">
      <div id="p-left">
        <div id="brand"><img src="assets/logo.png" alt="" /><span>CodePiler</span></div>
        <div id="p-head-3" class="head">Many files.<br /><span class="a">One prompt.</span></div>
      </div>
      <div id="sheet" data-layout-allow-overflow><div id="sheet-text" class="mono" data-layout-ignore data-layout-allow-overflow>${sheet}</div></div>
    </div>`,
            script
        })
    };
}
