# Grandmaster Go in the arcade launcher

Grandmaster Go runs on its own, but it is also built to be one of the games
of the [arcade launcher](https://github.com/rom/arcadelauncher): the
launcher starts it as a child process, frames it, shows its top 10 in the
shared hall of fame and takes the player back to the menu when they leave.

## Catalog entry

Add the entry from [`deploy/arcade/grandmastergo.catalog.json`](../deploy/arcade/grandmastergo.catalog.json)
to the `games` array of the launcher's configuration, and copy the cover
[`deploy/arcade/grandmastergo.jpg`](../deploy/arcade/grandmastergo.jpg)
(960 × 600) to the launcher's `web/img/covers/`.

```json
{
  "id": "grandmastergo",
  "title": "Grandmaster Go",
  "players": "1-2",
  "command": "grandmastergo",
  "args": ["-listen", "{address}", "-port", "{port}", "-data-dir", "{data}",
           "-trusted-proxies", "127.0.0.1/32,::1/128"],
  "healthPath": "/healthz",
  "nativeGamepad": true,
  "highScores": {
    "paths": ["/api/scores?difficulty=all"],
    "list": "entries", "name": "name", "score": "score", "date": "date", "detail": "difficulty",
    "submitPath": "/api/scores"
  },
  "source": { "repo": "https://github.com/rom/GrandmasterGo", "build": "make build",
              "install": ["bin/grandmastergo:grandmastergo"] }
}
```

(abridged – the file also has the description, tags, controls and key map.)

`make build` needs only Go: it compiles the engine to WebAssembly
(`web/wasm/engine.wasm`) and then the server, which embeds the whole client.

Any other option can be appended to `args`, for example
`"-difficulty", "hard"`, `"-board-size", "13"`, `"-view", "2d"`,
`"-language", "sv"` or `"-skip-intro"`; see [USAGE.md](USAGE.md).

## How the pieces fit

| Launcher expects | Grandmaster Go provides |
|---|---|
| `{address}`, `{port}`, `{data}` arguments | `-listen`, `-port`, `-data-dir` flags |
| a health check | `GET /healthz` → `ok` |
| start-up and shutdown under its supervision | listens immediately; `SIGTERM` shuts down gracefully within `timeouts.shutdown` (10 s) |
| the client IP behind its gateway | `-trusted-proxies 127.0.0.1/32,::1/128` takes it from `X-Forwarded-For` |
| a high-score list | `GET /api/scores?difficulty=all` → `{"entries":[{"name","score","date","difficulty",…}]}` |
| "a round is over" | the client `POST`s `/api/scores` when a won game is entered in the top 10; the launcher's bridge sees the `submitPath` and reads `score` from the body |
| framing | the gateway rewrites the game's `frame-ancestors` to the launcher origin; nothing to configure |
| gamepads | `nativeGamepad: true` – the game reads the Gamepad API itself (standard mapping: A place, B pass, X hint, Y 2D/3D, LB/RB rotate, Start pause, Back undo) |
| leaving the game | holding Esc is handled by the launcher's bridge; the game's own *Exit* menu entry posts `{source: 'arcade-bridge', type: 'exit'}` to the parent frame |

The launcher's key map (`keys`) sends the arcade buttons as the keys the
game already understands: the stick moves the board cursor, **A** places a
stone (Space), **B** passes (P), **X** asks for a hint (H), **Y** switches
between the 2D and 3D boards (V), **Start** confirms (Enter) and **Select**
pauses (Escape).

### Exit

When Grandmaster Go detects that it runs in a frame (`window.parent !==
window`), it:

- shows **Exit to arcade** on the title screen and in the pause menu;
- posts `{ source: 'arcade-bridge', type: 'exit', game: 'grandmastergo' }`
  to the parent (targeted at the launcher's origin from
  `location.ancestorOrigins` or the referrer), which the launcher accepts
  from the game's own frame and origin;
- fades out its music first, so nothing keeps playing while the launcher
  takes over;
- hides the fullscreen toggle (the launcher manages fullscreen) and shows
  "Hold Esc to leave the arcade" on the title screen.

Standalone, *Exit* opens `exitUrl` when one is configured and is hidden
otherwise.

### Pausing and resuming

The game pauses itself — AI thinking, animations, the 3D renderer and the
music — when the page is hidden (for example when the player switches tabs
or the launcher is minimized). A game in progress is stored in the browser
after every move, so it survives the launcher stopping the game process:
**Continue** appears on the title screen.

### Scores

Only wins against the computer score. The server never trusts the client's
number: it replays the submitted move list with the same Go engine, checks
that the game is over and won by the player, scores it and recomputes the
points (difficulty × board size × margin × handicap) before accepting the
entry. See [DESIGN.md](DESIGN.md#scoring-the-top-10).

### Sandboxing

Inside the launcher, the game process is confined twice: by the launcher
(its own Landlock/seccomp rules for every game, and the SELinux domain
`arcade_game_t` or the AppArmor child profile `arcade//game`) and by
Grandmaster Go's own sandbox, which stacks on top. Both allow writing only
the game's data directory. The AI runs in the player's browser, so the
server process stays small and idle between requests.

## Manual test

In the launcher's checkout, after adding the entry to `configs/arcade.json`:

```bash
make games
```

clones this repository, runs `make build` and installs `bin/grandmastergo`
as described by the `source` block. Start the launcher and open it: the
Grandmaster Go tile appears with its cover; its top 10 shows in the hall of
fame after the first won game.
