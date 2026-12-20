# Clip 4: Presets

**Point:** an expert system prompt and a ready-made task, one click each.
**README:** Prompt Wrapper. **GIF:** `.github/media/presets.gif`, about 18 s.
**Project:** the app's sample project.
**Files:** [presets.mjs](../presets.mjs), [films/presets.mjs](../films/presets.mjs)

## Steps

1. Open the sample project (before the film starts) and click **System prompt**.
2. In the dialog, open **Language presets** and choose **JavaScript / TypeScript**.
3. Open **Task presets** and choose **Find and fix bugs**.
4. Click **Done** and scroll the prompt to its top, where the system prompt now comes first.

The script fails if either text stays short or the header button doesn't name the preset.

## Film

| From     | Camera                             | Caption                                     |
| -------- | ---------------------------------- | ------------------------------------------- |
| `panel`  | whole page                         | Tell the AI **how to work**                 |
| `system` | the dialog, from `dialog` on       | 12 expert **system prompts**                |
| `task`   | stays                              | 18 ready-made **tasks**                     |
| `closed` | the prompt, with the task below it | Wrapped around your code, **in one prompt** |

`film.mjs` counts the presets in `src/lib/prompt-presets.ts` for the 12 and the 18.
