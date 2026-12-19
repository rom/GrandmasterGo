# Grandmaster Go – architecture

Grandmaster Go is one static Go binary that serves a single-page web game.
The game logic – rules, scoring and the AI – is written once in Go and runs
in two places: natively in the server (to verify top-10 submissions) and as
WebAssembly in the browser (to play).

```
                         ┌──────────────────────── browser ───────────────────────────┐
                         │                                                             │
 bin/grandmastergo       │  main.js (App: screens, settings, demo, campaign)           │
 ┌──────────────────┐    │    ├─ game.js (Match: turns, HUD, counting) ── golocal.js   │
 │ cmd/grandmastergo│    │    │     └─ engine.js ── engine.wasm (rules, scoring)       │
 │  config  sandbox │    │    │                └── ai-worker.js ── engine.wasm (AI)     │
 │  server  scores ─┼─┐  │    ├─ board2d.js (canvas) / board3d.js (three.js WebGL)        │
 │     │      │     │ │  │    ├─ scenery*.js (SVG + canvas backgrounds)                │
 │  embed web/  engine│ │  │    ├─ characters*.js (rigged SVG masters) · cinema.js      │
 └──────────────────┘ │  │    ├─ audio*.js (Web Audio synthesis)                       │
        ▲             │  │    └─ input.js (keyboard, gamepad) · i18n.js · store.js     │
        │ HTTP(S)     │  └─────────────────────────────────────────────────────────────┘
        └─────────────┴── GET static files, /api/config, /api/scores · POST /api/scores
```

## Repository layout

| Path | Contents |
|---|---|
| `cmd/grandmastergo` | the server's `main`: configuration, sandbox, listeners, signals |
| `cmd/wasm` | the engine's WebAssembly entry point: the `GoEngine` JavaScript API |
| `internal/engine` | board, rules, game record, scoring, Monte-Carlo AI, points formula |
| `internal/scores` | the top-10 store and the verification of submitted games |
| `internal/server` | HTTP handlers, security headers, TLS, static files |
| `internal/config` | defaults → JSON file → environment → flags, validation |
| `internal/sandbox` | Landlock, seccomp, capabilities, user switch (shared with the arcade family) |
| `web/` | the client; `web/embed.go` embeds it into the binary |
| `web/test` | Node tests (translations, engine via WebAssembly) |
| `web/dev` | stand-alone test pages for renderers, characters, scenery, audio (not embedded) |
| `deploy/` | systemd units, SELinux policy, AppArmor profile, arcade catalog entry |
| `scripts/` | install, self-signed certificates, Let's Encrypt |
| `tools/` | font subsetting |
| `docs/` | this documentation |

## The engine (`internal/engine`)

**Board.** A padded one-dimensional array ((N+2)² points with a border of
"edge" cells), so neighbours are `p±1` and `p±W` without bounds checks.
Groups are linked lists (`next` ring + `head`) with incrementally
maintained *pseudo-liberties* and, per group, the sum and sum of squares of
liberty positions: a group is in atari exactly when `pl·sumSq == sum²`, and
its last liberty is `sum/pl` – O(1) atari detection, which the playouts
need constantly. Zobrist hashing (fixed seed) covers stones and the side to
move for superko.

**Rules.** A `Rules` value combines scoring (`territory`, `area`,
`stones`), ko (`simple`, `positional` or `situational` superko), suicide
(allowed or not), komi and handicap compensation (none, n, n − 1).
Presets cover Japanese, Korean, Chinese, AGA, New Zealand, Ing,
Tromp–Taylor and stone counting; any combination is valid ("custom").

**Game.** `Game` holds the board, the move list and the positional history
(hashes) for superko checks, handles passes, resignation, undo, replay from
a record (`pd,dd,-,…`) and SGF export.

**Scoring.** `Score(dead)` removes the given dead stones, flood-fills empty
regions and assigns those bordered by one colour; territory scoring counts
territory + prisoners (dead stones count as prisoners), area scoring counts
stones + territory, stone scoring counts stones. Komi and handicap
compensation are added; the result is a margin and `B+3.5`-style string.

**AI.** Monte-Carlo tree search with RAVE (rapid action value estimation)
and heuristic priors:

- *Playouts* use the light tactical policy: capture a group in atari, save
  one's own group in atari if the escape gains liberties, avoid
  self-atari of larger groups and filling one's own eyes, otherwise random.
- *Priors* seed each child's statistics: captures, saving groups,
  atari, self-atari penalties, line bonuses in the opening (3rd/4th line),
  empty corners and distance to the last move.
- *Progressive widening* expands only the best prior moves at first (at
  the root all legal moves, checked with full superko).
- The best child by visits is chosen; low levels sample with a
  temperature or play a deliberate blunder, the lowest level uses only the
  priors. The AI resigns hopeless games (win rate < 6 %), passes when the
  opponent passed and passing wins, and stops filling its own territory.
- *Ownership* (for counting, hints and the estimate heat map) is the
  average final owner of each point over many playouts; groups mostly owned
  by the opponent are proposed as dead.

Levels differ in playouts and time (super easy: priors only; insane: 60 000
playouts or 12 s). Native speed is about 35 µs per 9×9 playout and 140 µs
per 19×19 playout; WebAssembly is roughly 2–3× slower.

**Points.** `Points` turns a won game into a top-10 score:
`(1000 + 10·margin) · difficultyWeight · sizeFactor · handicapFactor`,
with margin capped at 120 (a resignation counts as 30), weights
1, 2, 4, 7, 11, 16 from super easy to insane, `sizeFactor = 0.35 + 0.65·n²/361`
and handicap factors that reward giving and discount receiving stones.

## WebAssembly bridge (`cmd/wasm`, `web/js/engine.js`)

`cmd/wasm` builds with `GOOS=js GOARCH=wasm` and registers a global
`GoEngine` with JSON-in/JSON-out functions over integer game handles:
`newGame`, `state`, `check`, `play`, `pass`, `resign`, `undo`, `think`,
`ownership`, `score`, `points`, `sgf`, `handicapPoints`, `maxHandicap`,
`presets`, `free`. `engine.js` wraps them in a `GoGame` class.

The browser loads **two instances**: one on the main thread for the rules
(every call is microseconds) and one in a module Web Worker
(`ai-worker.js`) for `think` and `ownership`. The worker rebuilds the game
from its record (`moves`) for each request, so the two never share state,
and thinking never blocks rendering. `AI.cancelAll()` drops answers that
are no longer wanted (undo, quit).

## Server (`internal/server`, `internal/scores`)

| Route | Purpose |
|---|---|
| `GET /` and static files | the embedded client, with `ETag`, gzip for text and WebAssembly, `Cache-Control: no-cache` |
| `GET /api/config` | gameplay defaults from the configuration, lists of rules/themes, version |
| `GET /api/scores?difficulty=…\|all` | top 10 per difficulty, or all merged (arcade format) |
| `POST /api/scores` | submit a won game for the top 10 |
| `GET /healthz`, `/readyz` | liveness, readiness |

A submission carries the player name, claimed score, difficulty, board
size, full rules, handicap, the player's colour, the move record, the dead
stones and the time played. `scores.Submission.Validate` replays the record
move by move with `engine.Replay`, requires a finished game won by the
player (by score or by the AI's resignation), scores it with the submitted
dead stones and recomputes `engine.Points`; only an exact match is stored.
The store keeps `maxEntries` per difficulty in `dataDir/scores.json`,
written atomically (temp file + rename).

## Client (`web/`)

No framework and no build step: ES modules, served as they are. All DOM is
built with `el()`/`textContent` (no `innerHTML`), all styles come from CSS
files (CSP `style-src 'self'`).

| Module | Responsibility |
|---|---|
| `main.js` | `App`: boot (config, settings, translations, engine, optional modules), screen and overlay stack, settings application, campaign progress, demo/attract mode and idle timer, cut-scenes, top-10 submission, SGF download, visibility pause, arcade exit |
| `game.js` | `Match`: one game – turn loop, AI requests with a minimum "thinking" time, move/capture/atari events for renderer, audio, scenery and characters, hints, territory estimate, counting phase (dead stones), result and points |
| `screens.js` | every screen and dialog: title, campaign, setup, top 10, settings, help, pause, counting, result |
| `board2d.js` | canvas board: procedural wood texture, lines, hoshi, coordinates, stones with gradients and shell/slate textures, last-move marker, territory and heat overlays, placement/capture animations, hover ghost |
| `board3d.js`, `boardart.js` | three.js scene: goban with procedural wood (kaya grain), legs, bowls with stones, tatami floor, lights and soft shadows, physically based stones (slate, clamshell, jade, glass), drop and capture animations, orbit/zoom camera, raycast picking |
| `scenery*.js` | six animated backgrounds as SVG layers + canvas particles: Japanese garden (sakura, koi pond, bridge), Korean palace with 바둑 signboards, Japanese castle at dusk, Chinese mountains with 围棋 lanterns and signs, Shinto shrine at night with torii and 神社 plaques, storm with a coiling dragon |
| `characters*.js` | six masters as rigged, layered SVG illustrations: breathing, blinking, gaze, expressions, lip-sync while speaking, gestures (place stone, bow, think, celebrate, despair) |
| `cinema.js` | film sequences built from scenery, characters, calligraphy and camera moves: opening film, match intros, victory/defeat scenes, the finale |
| `audio*.js` | music and effects synthesized with the Web Audio API: one composed piece per scenario (koto/gayageum/guzheng/shakuhachi-like voices, drums, bells), menu, intro, victory, defeat and demo themes; stone clicks, captures, gongs, UI sounds; reverb, ducking under dialogue, intensity that follows the game |
| `input.js` | keyboard → actions with rebinding, Gamepad API polling with repeat |
| `store.js` | settings, profile, campaign progress and the game in progress in `localStorage` |
| `i18n.js` | `t()`/`tList()` over JSON tables per module and language, plural forms, placeholders |
| `arcade.js` | frame detection and the exit message for the arcade launcher |

Rendering is layered: `#scenery` (background) → `#stage` (board, 2D or 3D)
→ `#hud` → `#ui` (screens) → `#overlays` (dialogs) → `#cinema` (films) →
`#toasts`. Every animated layer pauses when the page is hidden, when the
game is paused or when animations are turned off, and honours
`prefers-reduced-motion`.

### Responsiveness

Font size and spacing scale with the viewport (`clamp()` on the root font
size), so the same layout fits a phone, a tablet and a 4K TV. Portrait
phones get the board on top and compact player strips below; landscape
layouts place the masters at both sides of the board. The 3D renderer
limits the device pixel ratio to keep 4K at 60 fps, and falls back to 2D
without WebGL.

## Build

`make build` = `make wasm` (engine → `web/wasm/engine.wasm`, plus the
matching `wasm_exec.js` from the Go installation) + `go build` of the
server, which embeds `web/`. Fonts are subsets of OFL brush and serif fonts
generated by `tools/build-fonts.py`; three.js is vendored under
`web/vendor/three` with its MIT license.
