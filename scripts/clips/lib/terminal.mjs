// Clip 6: a terminal session, typed out. Every line of output is what the CLI printed when
// the film was built, so the clip can't show something the package doesn't do.

import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { dirname, join, resolve } from "node:path";

const CLI = resolve("packages/codepiler/bin/codepiler.js");
const PROJECT = join(".clips", "fixtures", "sample-todo-api");
const PROMPT_LINES = 14;

/** Writes the app's sample project to disk, so the CLI has a folder to read. */
async function writeSample() {
    // the "@/" alias means nothing to Node, and the file only imports a type through it
    const source = readFileSync("src/lib/sample-project.ts", "utf8").replace(/^import .*$/gm, "");
    const js = stripTypeScriptTypes(source);
    const { getSampleProject } = await import(
        `data:text/javascript;base64,${Buffer.from(js).toString("base64")}`
    );
    for (const { path, content } of getSampleProject()) {
        const target = join(dirname(PROJECT), path);
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, content);
    }
}

const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function terminalFilm() {
    execFileSync(process.execPath, [CLI, "--version"]);
    await writeSample();
    const run = (...args) => {
        const result = spawnSync(process.execPath, [CLI, ...args], {
            cwd: PROJECT,
            encoding: "utf8",
            env: { ...process.env, NO_COLOR: "1" }
        });
        if (result.status !== 0) throw new Error(result.stderr);
        return result;
    };
    const lines = (text) => text.replace(/\r/g, "").trimEnd().split("\n");

    const list = run("ls", "src");
    // the prompt goes to prompt.md, so the terminal shows only the summary
    const prompt = run("src", "-t", "Why does toggling a missing todo crash?");
    const steps = [
        { command: "npx codepiler ls src", output: lines(list.stdout + list.stderr) },
        {
            command: 'npx codepiler src -t "Why does toggling a missing todo crash?" > prompt.md',
            output: lines(prompt.stderr)
        },
        {
            command: `head -n ${PROMPT_LINES} prompt.md`,
            output: lines(prompt.stdout).slice(0, PROMPT_LINES)
        }
    ];

    const rows = [];
    const cues = [];
    let t = 0.5;
    for (const [s, step] of steps.entries()) {
        const id = `cmd-${s}`;
        const typing = Math.min(2.4, step.command.length * 0.045);
        cues.push({ kind: "type", id, at: t, duration: typing, chars: step.command.length });
        step.at = t;
        rows.push(
            `<div class="row cmd" data-layout-allow-occlusion id="${id}"><span class="prompt">$ </span>${[
                ...step.command
            ]
                .map((c) => `<span class="c">${escape(c)}</span>`)
                .join("")}</div>`
        );
        t += typing + 0.35;
        step.output.forEach((line, i) => {
            const cls = line.startsWith("=====") ? "row out file" : "row out";
            rows.push(
                `<div class="${cls}" data-layout-allow-occlusion id="out-${s}-${i}">${escape(line) || " "}</div>`
            );
            cues.push({ kind: "show", id: `out-${s}-${i}`, at: Number(t.toFixed(3)) });
            t += 0.05;
        });
        rows.push('<div class="row"> </div>');
        step.rowEnd = rows.length;
        t += s === steps.length - 1 ? 3 : 1.7;
    }
    const duration = Number(t.toFixed(2));

    // the window is shorter than the session, so it scrolls as a terminal does
    const ROW = 46;
    const VISIBLE = 21;
    const scrolls = steps.slice(1).map((step) => ({
        at: step.at + Math.min(2.4, step.command.length * 0.045) + 0.2,
        y: -Math.max(0, step.rowEnd - 1 - VISIBLE) * ROW
    }));

    return {
        duration,
        captions: [
            { at: 0, text: "In the terminal: **every file's tokens**" },
            {
                at: Number((steps[1].at - 0.2).toFixed(3)),
                text: "One command **builds the prompt**"
            },
            { at: Number((steps[2].at - 0.2).toFixed(3)), text: "The same prompt **as the app**" }
        ],
        stage: `<template>
  <style>
    #root { position: absolute; inset: 0; background: #e8f0ff; }
    #term { position: absolute; left: 60px; top: 50px; width: 1800px; height: 1100px; border-radius: 20px; background: #0f172a; overflow: hidden; box-shadow: 0 24px 60px rgba(15, 23, 42, 0.28); }
    #term-title { height: 66px; line-height: 66px; text-align: center; background: #1e293b; color: #cbd5e1; font: 400 34px/66px "Inter", sans-serif; }
    #term-view { position: absolute; left: 44px; right: 44px; top: 90px; height: ${VISIBLE * ROW}px; overflow: hidden; }
    .row { height: ${ROW}px; font: 400 34px/${ROW}px "JetBrains Mono", monospace; white-space: pre; color: #cbd5e1; }
    .cmd { color: #ffffff; font-weight: 700; }
    .prompt { color: #60a5fa; }
    .file { color: #93c5fd; }
  </style>
  <div id="root" data-composition-id="stage" data-start="0" data-duration="${duration}" data-width="1920" data-height="1320">
    <div id="term">
      <div id="term-title">sample-todo-api</div>
      <div id="term-view" data-layout-allow-overflow><div id="term-rows">
${rows.join("\n")}
      </div></div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    for (const cue of ${JSON.stringify(cues)}) {
      if (cue.kind === "show") {
        tl.fromTo("#" + cue.id, { opacity: 0 }, { opacity: 1, duration: 0.01 }, cue.at);
      } else {
        tl.fromTo("#" + cue.id, { opacity: 0 }, { opacity: 1, duration: 0.01 }, Math.max(0, cue.at - 0.4));
        tl.fromTo("#" + cue.id + " .c", { opacity: 0 }, { opacity: 1, duration: 0.01, stagger: cue.duration / cue.chars }, cue.at);
      }
    }
    for (const s of ${JSON.stringify(scrolls)}) tl.to("#term-rows", { y: s.y, duration: 0.35, ease: "power2.inOut" }, s.at);
    window.__timelines["stage"] = tl;
  </script>
</template>
`
    };
}
