import { WIDE, view } from "./views.mjs";

const film = {
    from: (m) => m.open.t,
    shots: [
        { at: (m) => m.open.t, view: WIDE },
        // the import card under the page header
        { at: (m) => m.summary.t + 0.1, view: view(0, 44, 1.7) },
        // the tree, from just under the search box
        { at: (m) => m.tree.t - 0.1, view: view(0, 339) },
        { at: (m) => m.warn.t - 0.2, view: view(253, 42, 1.455) }
    ],
    captions: [
        { at: (m) => m.open.t, text: () => "Open a project **with secrets in it**" },
        {
            at: (m) => m.summary.t + 0.1,
            text: (m) => `**${m.summary.skipped} files skipped**, .env and keys included`
        },
        { at: (m) => m.tree.t - 0.1, text: () => "Only **your code** gets in" },
        { at: (m) => m.warn.t - 0.2, text: () => "A key left in the code? **You're warned**" }
    ]
};

export default film;
