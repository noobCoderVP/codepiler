# Clip 5: Secrets

**Point:** secret files never get in, and a key left in the code is flagged.
**README:** Privacy and Performance. **GIF:** `.github/media/secrets.gif`, about 13 s.
**Project:** a small made-up app, `photo-uploads` (`leakyZip` in
[fixtures.mjs](../lib/fixtures.mjs)), with `.env`, `credentials.json`, `config/id_rsa`, a
lockfile, `dist/` and 240 files in `node_modules`.
**Files:** [secrets.mjs](../secrets.mjs), [films/secrets.mjs](../films/secrets.mjs)

Every credential in it is fake. The key in `src/storage.ts` is the example from AWS's own
documentation: it has the right shape, opens nothing, and secret scanners know it. Never put a
real one here.

## Steps

1. Open the ZIP with **Choose .zip**.
2. Rest the pointer on the import card, which says how many files were skipped and why.
3. Show the tree: only the code, `package.json` and `.env.example` are there.
4. Show the warning that names `src/storage.ts (AWS access key)`.

The script fails if a file that should be skipped is in the tree or the warning is missing.

## Film

| From      | Camera              | Caption                                       |
| --------- | ------------------- | --------------------------------------------- |
| `open`    | whole page          | Open a project **with secrets in it**         |
| `summary` | the import card     | **245 files skipped**, .env and keys included |
| `tree`    | the file tree       | Only **your code** gets in                    |
| `warn`    | the prompt's header | A key left in the code? **You're warned**     |

The number of skipped files comes from the recording.
