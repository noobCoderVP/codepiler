# Clip 2: Trim

**Point:** see which files cost the most and drop them in one move.
**README:** Choosing files. **GIF:** `.github/media/trim.gif`, about 17 s.
**Project:** CodePiler's own `src/lib` and `src/store` without tests, taken from one fixed commit
(`codepilerZip` in [fixtures.mjs](../lib/fixtures.mjs)). It is real code with real heavy files,
and it stays the same when the code changes.
**Files:** [trim.mjs](../trim.mjs), [films/trim.mjs](../films/trim.mjs)

## Steps

1. Open the ZIP with **Choose .zip** (before the film starts).
2. Click **Select all**. The script notes the files and tokens.
3. Click **By size**: the heaviest files come first.
4. Open **Any size**, choose **Custom range…** and type `4k` as the minimum. Only the biggest files are left.
5. Click **Deselect shown**. The script notes the new files and tokens.

The script fails if the heaviest file is still selected or the total fell by less than a quarter.

## Film

| From     | Camera                               | Caption                                    |
| -------- | ------------------------------------ | ------------------------------------------ |
| `all`    | whole page                           | The whole project: **too much to paste**   |
| `bysize` | file panel, from Tree / By size down | Sort files **by token cost**               |
| `range`  | stays                                | Show **only the big ones**                 |
| `drop`   | stays                                | Drop them **in one click**                 |
| `after`  | the prompt and its new total         | Without N files: **before → after tokens** |

The last caption's numbers come from the recording.
