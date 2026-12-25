# Wordle Noir

For those who play Wordle for the plot. Live at [wordlenoir.com](https://wordlenoir.com).

![The main menu: a detective's office in 3D](docs/images/menu.jpg)

No framework and no build step: the browser loads the files in `public/` directly as native ES modules. The scenes are live 3D (three.js), with rendered stills
where 3D isn't available. The models, textures, music and sounds are open-licensed work by many people: see [CREDITS.md](CREDITS.md).

## Run it locally

Requires [Node.js](https://nodejs.org) 18+. Nothing to install.

```sh
npm run dev      # http://localhost:8788  (add #speed10 to the URL to fast-forward scenes)
npm run check    # validate every scene pack and word list (add -- --coverage for pool sizes)
npm run e2e      # play a win, a loss and more in headless Chrome/Edge (Node 22+)
npm run levels   # measure every sound's loudness offline in headless Chrome/Edge (Node 22+)
npm test         # unit tests for the save system and other DOM-free modules
npm run preview  # optional: run under Cloudflare's real runtime via wrangler
```

Opening `public/index.html` straight from disk won't work, because browsers block ES modules on `file://`.

## Playing

"Open the case file" leads to the main menu: **New Game** (the story: ten chapters, nine interludes, and an ending decided by how you played), **Continue** (the story run, or a Random Case
in progress), **Chapter Select** (replay any chapter you've reached), **Random Case**, the **Dossier**, and **Settings** (volumes, text speed,
graphics quality, reduce motion/flashes, high-contrast tiles, hard mode, clear data). During a case, **Menu** or **Esc**
opens the in-game menu. Scenes you've already seen can be skipped (SKIP ▸▸, Esc or Space), and informant clues are kept in
**Notes** on the board. Settings → Data exports your case files to a file (or text) and imports them in another browser.

## Saves

Progress lives in the browser (`localStorage`, key `wordlenoir.save`): the case in progress, your Random Case record, settings and seen scenes.
A case in progress reopens from Continue after a reload or a closed tab.
If the browser won't store anything (some private modes), the game says so and keeps playing without saving.

## Deploying

Push to `main`. Cloudflare Workers Builds runs `npx wrangler deploy`, which reads `wrangler.jsonc` and
publishes only the `public/` folder. Everything outside `public/` stays private.

## Layout

```
public/                     ← everything that gets deployed
  index.html                  page markup
  css/                        one stylesheet per layer (base, title, menu, board, cinema, effects, overlays, hub, mobile, prefs)
  data/words/                 answers.txt and allowed.txt, one word per line
  images/                     favicon and social preview
  assets/                     models, textures, portraits, stills and audio (made by tools/assets)
  vendor/                     three.js
  js/
    main.js                   entry point: title screen, buttons, NOIR console hook
    core/                     shared helpers, timing (sleep/SPEED), DOM lookup
    audio/                    recorded music, effects and ambience, played by name
    fx/                       rain and film grain canvases
    art/                      the cast's portraits
    three/                    the 3D engine, the building kit and the 3D menu
      sets/                   one file per location
    cinema/                   the cutscene engine: stage, typewriter text, full-screen effects, script player
    script/                   scene-script parser (DOM-free)
    content/                  the story: cast, names, registry.js (loads scene packs, looks up scenes by ID)
      random/                 Random Case pack: intros, tail, rounds (cores/), informants, win/loss endings, openers, closers
      chapters/               story: the chapter manifest (index.js) and chapter packs c01–c10 (openings, cores, informants, endings, beats, interludes)
      endings/                story endings: six case endings, the easter egg, twelve life codas (loaded after chapter 10)
    game/                     rules and flow: state, scoring, board UI, case generation, informants, report, snapshots
      modes/                  game modes (random.js: Random Case, story.js: a campaign chapter or a replay)
    ui/                       screens around the game: screen manager, main menu, settings
    save/                     browser saves: one versioned localStorage document, migrations, progress rules
tools/                      dev server, scene validator, e2e test, level meter; assets/ makes everything in public/assets (not deployed)
tests/                      unit tests (not deployed)
docs/                       development guide + roadmap (DEVELOPMENT.md), scene-script reference
wrangler.jsonc              Cloudflare config
```

Modules under `script/`, `content/`, `audio/`, `save/`, `game/scoring.js`, `game/snapshot.js` and `game/words.js` don't touch the DOM
when imported, so Node tools (like `npm run check`) can load them.

## Adding content

- **A scene**: add `{ id, chapter, s: \`...\` }` to the right pool in `public/js/content/random/` (the Random Case pack). Give it the next
  free ID in that pool and never reuse or renumber one (IDs are save-data keys). Syntax: [docs/scene-scripts.md](docs/scene-scripts.md).
- **A case intro**: add `{ id: 'rnd.intro.<name>', chapter: 0, title, s }` to `random/intros.js`.
- **A location**: a row in `public/js/content/sets.js`, a builder in `public/js/three/sets/<name>.js` (registered in `sets/index.js`), and a still. See [DEVELOPMENT.md §1.9](docs/DEVELOPMENT.md).
- **A character**: add them to `public/js/content/cast.js`, and give them a face in `tools/assets/cast.mjs`.
- **A sound**: see [DEVELOPMENT.md §1.8](docs/DEVELOPMENT.md).
- **Words**: edit `public/data/words/*.txt`.

Run `npm run check` afterwards.

## Testing hooks

In the browser console, `NOIR` exposes the game state:

```js
NOIR.speed = 20;            // fast-forward (or load the page with #speed20)
NOIR.forceAnswer = 'crane'; // the next case uses this answer
NOIR.forceInf = true;       // force an informant every round (false = never)
NOIR.S                      // current case state
NOIR.MISSING                // {vars} a script referenced but nothing supplied
NOIR.scene('rnd.tail')      // any loaded scene by ID; NOIR.pack is the Random Case pack
NOIR.save.get()             // the save document; NOIR.save.reset() wipes it
NOIR.setting('hardMode', true) // change a setting as the Settings screen would
```
