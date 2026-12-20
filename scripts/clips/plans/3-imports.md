# Clip 3: Imports

**Point:** right-click a file to add what it imports, instead of hunting for it.
**README:** Choosing files, after clip 2. **GIF:** `.github/media/imports.gif`, about 12 s.
**Project:** the app's sample project.
**Files:** [imports.mjs](../imports.mjs), [films/imports.mjs](../films/imports.mjs)

## Steps

1. Open the sample project (before the film starts) and click **Clear**.
2. Tick `index.ts` only.
3. Right-click `index.ts` and choose **Add imports 2 levels deep (2)**.
4. `todos.ts` and `todo-service.ts` get ticked, and a toast says what was added.

The script fails unless the selection goes from 1 file to 3. `types.ts` stays out: it is three
levels away.

## Film

| From    | Camera                                  | Caption                                |
| ------- | --------------------------------------- | -------------------------------------- |
| `clear` | whole page                              | Start from **one file**                |
| `pick`  | the file tree; the menu opens inside it |                                        |
| `menu`  | stays                                   | Right-click to add **what it imports** |
| `added` | whole page: the toast and the new total | The code it needs, **in one click**    |
