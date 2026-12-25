# Wordle Noir 3D: status (2026-12-24)

Working notes. Delete this file when the branch is merged. What was built is described in docs/DEVELOPMENT.md (§1.8 sound, §1.9 pictures, §1.14 change log).

- Local branch `3d-noir`, off `origin/main` at 75c2376. Committed locally, **not pushed or merged**. A push to `main` deploys to wordlenoir.com.
- All seven steps of the plan are done: location fixes, stills, live 3D in the game, the 3D menu, portraits, recorded sound, credits, docs and tests.
- `main.txt` (empty) isn't part of this work.

## Left for a person

- **Listen.** Every sound was chosen from its description, timing, spectrum and measured loudness, never by ear. Swap any in `tools/assets/sounds.mjs`; a volume is one number in `LEVEL` (`public/js/audio/sfx.js`), `BEDS` or `LOOPS`.
- **Try real phones.** Phones were only tested as emulated screens on a desktop graphics card: check speed, heat, and that music starts on an iPhone.
- `tools/assets/.cache/` (about 1 GB, ignored by git) holds the downloaded originals. The builders can fetch them again, except the music, which came from incompetech.com by hand, and the posed animations.
- **An unexplained test failure, seen twice on 2026-12-24.** In two full `npm run e2e` runs, one scenario failed ("3D: the office…", then "transfer: export…"); the messages weren't kept. Neither came back in 8 more full runs and about 60 repeats of those scenarios. Both tests now depend less on the computer's speed, and a failure prints the game's state. If one returns, start from that line.
