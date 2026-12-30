# Changelog

## 0.3.0 (Unreleased)

- Dependency selection and `findDependencies` follow relative Dart `import`, `export` and `part` URIs, including conditional URIs. `dart:` and `package:` dependencies stay external.

## 0.2.0 (2026-12-23)

- New task preset, `architecture-diagram`: asks for an interactive architecture diagram of the codebase, as one HTML page.
- `--out` no longer piles its own file: a prompt written into the project was part of the next one.
- `codepiler | head` ends quietly instead of failing when the reader stops early.
- A regular expression that can match nothing, such as `a*`, no longer hangs on lines with emoji.
- Very long files, let in with a larger `--max-file-size`, no longer overflow the stack.
- Folders named like JavaScript's built-ins, such as `constructor`, no longer break the tree.
- A `.gitignore` inside an ignored folder no longer brings that folder's files back.
- Zips made on macOS keep their own top folder, and GitHub links with encoded characters such as
  `%20` find their folder. A download cut off halfway is tried again.
- GitHub links with a `.` or `..` part are refused: they could send the request, and your token,
  to another GitHub address than the repository's.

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
