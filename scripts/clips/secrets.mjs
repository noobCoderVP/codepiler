// Clip 5: secret files never get in, and a key pasted into code is flagged.
// See plans/5-secrets.md.

import { boxAround, openZip, waitForText } from "./lib/app.mjs";
import { sleep } from "./lib/cursor.mjs";
import { leakyZip } from "./lib/fixtures.mjs";

const KEPT_OUT = [".env", "credentials.json", "id_rsa", "package-lock.json", "bundle.js"];

export const prepare = leakyZip;

export default async function secrets(page, hand, mark, zip) {
    await mark("open");
    await openZip(page, hand, zip);
    await waitForText(page, "\\d+ skipped");

    const summary = await page.evaluateHandle(() =>
        [...document.querySelectorAll("p")].find((p) => /\d+ skipped/.test(p.textContent))
    );
    const skipped = await page.evaluate(
        (p) => Number(p.textContent.match(/(\d+) skipped/)[1]),
        summary
    );
    await mark("summary", await boxAround(summary), { skipped });
    await hand.hover(summary, "the import summary");
    await sleep(2000);

    await mark("tree");
    for (const name of KEPT_OUT) {
        if (await page.$(`button[title^="Open ${name} ("]`)) throw new Error(`${name} got in`);
    }
    await hand.hover(await page.$('button[title^="Open storage.ts ("]'), "storage.ts");
    await sleep(1600);

    const alert = await page.evaluateHandle(() =>
        [...document.querySelectorAll('[role="alert"]')].find((a) =>
            /contains a secret/.test(a.textContent)
        )
    );
    const text = await page.evaluate((a) => a?.textContent ?? "", alert);
    if (!text.includes("src/storage.ts (AWS access key)")) throw new Error(`Warning: "${text}"`);
    await mark("warn", await boxAround(alert));
    await hand.hover(alert, "the secret warning");
    await sleep(2800);
}
