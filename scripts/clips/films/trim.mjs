import { EDITOR, WIDE, view } from "./views.mjs";

const thousands = (n) => `${Math.round(n / 1000)}K`;

const film = {
    from: (m) => m.all.t - 0.5,
    shots: [
        { at: (m) => m.all.t - 0.5, view: WIDE },
        // the file panel from the Tree / By size switch down
        { at: (m) => m.bysize.t - 0.3, view: view(0, 185) },
        { at: (m) => m.after.t + 0.2, view: EDITOR }
    ],
    captions: [
        { at: (m) => m.all.t - 0.5, text: () => "The whole project: **too much to paste**" },
        { at: (m) => m.bysize.t, text: () => "Sort files **by token cost**" },
        { at: (m) => m.range.t, text: () => "Show **only the big ones**" },
        { at: (m) => m.drop.t, text: () => "Drop them **in one click**" },
        {
            at: (m) => m.after.t + 0.2,
            text: (m) =>
                `Without ${m.after.dropped} files: **${thousands(m.total.tokens)} → ${thousands(m.after.tokens)} tokens**`
        }
    ]
};

export default film;
