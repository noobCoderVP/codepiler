// Makes a scripted session look like a person using the app: a visible pointer, eased
// movement, clicks with a ripple and typing at an uneven pace.

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Headless Chrome draws no mouse pointer, so the page gets one of its own. It follows the
// real mouse events Puppeteer sends, so what's drawn is exactly where the clicks land.
const OVERLAY = () => {
    const install = () => {
        if (document.getElementById("__clip-cursor")) return;
        const style = document.createElement("style");
        style.textContent = `
            #__clip-cursor { position: fixed; left: 0; top: 0; z-index: 2147483647;
                pointer-events: none; transform: translate(-100px, -100px);
                filter: drop-shadow(0 1px 2px rgba(0,0,0,.35)); }
            .__clip-ripple { position: fixed; z-index: 2147483646; pointer-events: none;
                width: 34px; height: 34px; margin: -17px 0 0 -17px; border-radius: 50%;
                background: rgba(37, 99, 235, .35); animation: __clip-ripple .45s ease-out forwards; }
            @keyframes __clip-ripple { from { transform: scale(.3); opacity: 1 }
                to { transform: scale(1.4); opacity: 0 } }`;
        document.head.append(style);

        const cursor = document.createElement("div");
        cursor.id = "__clip-cursor";
        cursor.innerHTML = `<svg width="22" height="22" viewBox="0 0 24 24">
            <path d="M3 2 L3 19 L7.5 14.8 L10.6 21.5 L13.6 20.2 L10.6 13.6 L16.8 13.6 Z"
                fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
        document.body.append(cursor);

        addEventListener(
            "mousemove",
            (e) => (cursor.style.transform = `translate(${e.clientX - 3}px, ${e.clientY - 2}px)`),
            true
        );
        addEventListener(
            "mousedown",
            (e) => {
                const ripple = document.createElement("div");
                ripple.className = "__clip-ripple";
                ripple.style.left = `${e.clientX}px`;
                ripple.style.top = `${e.clientY}px`;
                document.body.append(ripple);
                setTimeout(() => ripple.remove(), 500);
            },
            true
        );
    };
    if (document.body) install();
    else addEventListener("DOMContentLoaded", install);
};

export async function installCursor(page) {
    await page.evaluateOnNewDocument(OVERLAY);
}

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export function createHand(page, start = { x: 640, y: 420 }) {
    let at = { ...start };

    /** Glides the pointer to (x, y) on a slight curve, taking longer for longer distances. */
    async function moveTo(x, y) {
        const distance = Math.hypot(x - at.x, y - at.y);
        const duration = Math.min(620, 320 + distance * 0.4);
        const frames = Math.max(8, Math.round(duration / 16));
        // a small sideways bow, so the path isn't a ruler-straight line
        const bow = Math.min(40, distance * 0.08);
        const nx = -(y - at.y) / (distance || 1);
        const ny = (x - at.x) / (distance || 1);
        for (let i = 1; i <= frames; i++) {
            const t = easeInOut(i / frames);
            const arc = Math.sin(Math.PI * t) * bow;
            await page.mouse.move(
                at.x + (x - at.x) * t + nx * arc,
                at.y + (y - at.y) * t + ny * arc
            );
            await sleep(duration / frames);
        }
        at = { x, y };
    }

    /** The centre of the element, failing the run if it isn't on screen. */
    async function centreOf(handle, what) {
        if (!handle) throw new Error(`Couldn't find ${what}`);
        const box = await handle.boundingBox();
        if (!box) throw new Error(`${what} isn't visible`);
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    }

    async function click(handle, what, { button = "left" } = {}) {
        const { x, y } = await centreOf(handle, what);
        await moveTo(x, y);
        await sleep(150);
        await page.mouse.down({ button });
        await sleep(70);
        await page.mouse.up({ button });
    }

    async function hover(handle, what) {
        const { x, y } = await centreOf(handle, what);
        await moveTo(x, y);
    }

    /** Types into the focused element at a quick, uneven pace, pausing a little after punctuation. */
    async function type(text) {
        for (const char of text) {
            await page.keyboard.type(char);
            await sleep(22 + Math.random() * 18 + (/[,.?!]/.test(char) ? 110 : 0));
        }
    }

    return { moveTo, click, hover, type };
}
