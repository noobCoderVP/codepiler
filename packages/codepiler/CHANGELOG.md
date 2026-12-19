# Changelog

## 0.1.0 (2026-12-19)

The first release: what the CodePiler web app does, from the terminal and from code.

- The `codepiler` command builds one prompt from a folder, a zip or a public GitHub repo, and
  writes it to stdout, a file or the clipboard.
- It skips dependency and build folders, binary and minified files, files over 200 KB, secret
  files and everything your `.gitignore` files name, as the app does.
- Files can be chosen by path, glob, extension, token count, content and line range, and the
  files they import (or that import them) can be added.
- The app's 12 system prompts and 18 task presets are built in, in four formats: text,
  Markdown, XML and JSON.
- Totals can be checked against a model's context window or a budget of your own, and the
  chosen files are scanned for keys and tokens. `--strict` fails a CI job on either.
- `codepiler ls`, `codepiler presets` and `codepiler models` show what would be included, the
  presets and the models.
- The library exports `pile()` for Node and `pileFiles()` from `codepiler/core`, which runs in
  any JavaScript runtime, with the building blocks behind them.
