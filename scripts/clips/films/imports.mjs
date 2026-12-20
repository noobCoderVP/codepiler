import { FILES, WIDE } from "./views.mjs";

const film = {
    from: (m) => m.clear.t - 0.6,
    shots: [
        { at: (m) => m.clear.t - 0.6, view: WIDE },
        { at: (m) => m.pick.t - 0.5, view: FILES },
        // wide again for the toast and the new total
        { at: (m) => m.added.t + 0.7, view: WIDE }
    ],
    captions: [
        { at: (m) => m.clear.t - 0.6, text: () => "Start from **one file**" },
        { at: (m) => m.menu.t, text: () => "Right-click to add **what it imports**" },
        { at: (m) => m.added.t, text: () => "The code it needs, **in one click**" }
    ]
};

export default film;
