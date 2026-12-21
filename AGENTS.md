# AGENTS.md

Vanilla JS Pac-Man (HTML/CSS/JS, no build system, no dependencies, no package.json). This repo is used to practice spec-driven development.

## Spec workflow

- Skills live in `.agents/skills/` (`spec` = `/spec`, `spec-impl` = `/spec-impl`) and are pinned in `skills-lock.json` (source: `Klerith/fernando-skills`); do not hand-edit them without updating the lock.
- Both skills have `disable-model-invocation: true`: run their workflows only when the user explicitly invokes `/spec` or `/spec-impl`.
- Specs belong in `specs/NN-slug.md` (no `specs/` folder exists yet; `/spec` creates it starting at `01-`). Optional config `/spec` seeds if missing: `specs/.spec-config.yml` (`AutoCreateBranch` defaults `true`, `AutoCommitSteps` defaults `false`).
- `/spec` only writes the spec and leaves state `Draft`; never implement a Draft/In review/Implemented spec, and never mark a spec `Approved` on the user's behalf.
- Specs, UI text, and code comments are in Spanish; match existing wording/state terms if specs appear.

## Running and verifying

- No test suite, linter, or build step. Verify changes manually in a browser.
- Serve the app from `src/` (not repo root): `python3 -m http.server 8000 --directory src`, then open `http://localhost:8000`. Opening `src/index.html` directly also works.
- Quick syntax check: `node --check src/js/<file>.js`.

## Architecture / gotchas

- Load order is hardcoded in `src/index.html`: `maze.js` → `game.js` → `render.js` → `main.js`. Classic scripts, no ES modules; files communicate via `window` globals (`MAZE`, `TUNNEL_ROW`, `PACMAN_START`, `GHOST_STARTS`, `createGame`, `update`, `DIRS`, `draw`). Keep the order and export new symbols on `window`.
- `src/js/`: `maze.js` = immutable `MAZE` parsed from 31×28 strings + spawn/tunnel constants; `game.js` = state and rules (`createGame`, `update`), copies `MAZE` into `game.grid`; `render.js` = canvas drawing at `TILE = 20` (560×620 canvas, matches 28×31 grid); `main.js` = game loop, keyboard, overlay screens.
- Grid tiles: `0` empty, `1` wall, `2` dot, `3` ghost-pen door (blocks Pac-Man only). Coordinates are cell-based, origin top-left; actors move at fractional cells/frame (`0.125`/`0.1`) and only turn on aligned cells — keep speeds such that alignment math still works.
- UI is a single `<canvas id="game">` with an HTML `#overlay`; state strings are `'start' | 'playing' | 'won' | 'lost'`.
