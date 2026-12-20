import { EDITOR, WIDE, view } from "./views.mjs";

const film = {
    from: (m) => m.panel.t - 0.6,
    shots: [
        { at: (m) => m.panel.t - 0.6, view: WIDE },
        // the whole dialog, which grows a little when the presets fill it
        { at: (m) => m.dialog.t - 0.1, view: view(160, 102, 1.33) },
        { at: (m) => m.closed.t, view: EDITOR }
    ],
    captions: [
        { at: (m) => m.panel.t - 0.6, text: () => "Tell the AI **how to work**" },
        {
            at: (m) => m.system.t,
            text: (m, presets) => `${presets.system} expert **system prompts**`
        },
        { at: (m) => m.task.t, text: (m, presets) => `${presets.task} ready-made **tasks**` },
        { at: (m) => m.closed.t, text: () => "Wrapped around your code, **in one prompt**" }
    ]
};

export default film;
