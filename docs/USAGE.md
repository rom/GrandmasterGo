# Grandmaster Go – usage

## Quick start

```bash
make build
```

```bash
./bin/grandmastergo -port 8080 -data-dir data -sandbox=false
```

Open <http://localhost:8080/>. (`-sandbox=false` only keeps a developer run
simple; the sandbox works unprivileged too, see [SECURITY.md](SECURITY.md).)

`make run PORT=9000` builds and runs with the example configuration;
`make demo` starts straight into the attract mode.

## Playing

The title screen offers:

| Entry | What it does |
|---|---|
| **Path of the Masters** | the campaign: beat six masters in order, from Haru (super easy, 9×9, Japanese garden) to Ryūjin the dragon (insane, 19×19). Each match opens with a short film, each win with a victory scene; beating Ryūjin plays the finale. |
| **Free play** | any master, board size (5×5 to 25×25), rule set, komi, handicap, colour and scenery |
| **Two players** | two people on one device (hot seat) |
| **Demo** | two masters play each other with a commentary banner; starts by itself after `demoIdle` seconds on the title screen. Any key or tap ends it. |
| **Top 10** | the best wins per difficulty |
| **Settings**, **Help** | see below; Help is the full online manual (rules, scoring, controls, strategy) in English and Swedish |
| 🇬🇧 🇸🇪 flags (top right) | switch between English and Swedish in one tap; the same flags are at the bottom of the pause menu (Esc) during a game, and in **Settings → Language**. The first visit follows the browser's language (or `-language`). |
| **Continue** | resumes the game in progress (saved in the browser after every move) |

### During a game

- Click or tap an intersection to play; with a keyboard or gamepad, move
  the cursor and press Space/Enter (A). A translucent stone shows where you
  would play; illegal points (occupied, suicide, ko) are refused with a
  reason.
- **Pass**, **Undo** (takes back your last move and the master's reply),
  **Hint** (the three best moves the AI sees), **Estimate** (territory
  heat map), **2D / 3D** and **Menu** are on the action bar.
- In 3D, drag to orbit, scroll or pinch to zoom, or use Q/R (rotate),
  PgUp/PgDn (tilt), +/− (zoom) and C (reset camera).
- The game ends after two consecutive passes. The AI marks the stones it
  believes are dead; click a group to toggle it, then **Accept**. Choosing
  **Resume play** continues the game instead. Resigning is in the pause
  menu.
- A won game against a master can be entered in the top 10 and saved as
  SGF.

### Rules and scoring

| Rule set | Scoring | Ko | Suicide | Komi | Handicap compensation |
|---|---|---|---|---|---|
| Japanese | territory | simple ko | no | 6.5 | – |
| Korean | territory | simple ko | no | 6.5 | – |
| Chinese | area | positional superko | no | 7.5 | n |
| AGA | area (equivalent to territory with pass stones) | situational superko | no | 7.5 | n − 1 |
| New Zealand | area | situational superko | yes | 7 | – |
| Ing | area | situational superko | yes | 8 | n |
| Tromp–Taylor | area | positional superko | yes | 7.5 | – |
| Stones | stones on the board | positional superko | no | 0 | – |

*Free play* can combine any scoring, ko rule, suicide rule and komi
("custom"). Handicap stones (2–9 on odd boards of 7×7 and up) are placed on
the traditional star points.

### Difficulty levels

| Level | Master | AI |
|---|---|---|
| Super easy | Haru | intuition only, frequent blunders |
| Easy | Min-ji | 300 playouts, some blunders |
| Normal | Akane | 2 000 playouts |
| Hard | Wei | 7 000 playouts |
| Super hard | Kage | 20 000 playouts |
| Insane | Ryūjin | 60 000 playouts, up to 12 s per move |

Thinking time scales with `aiTimeScale` and the *AI speed* setting. The AI
is a Monte-Carlo tree search (RAVE, tactical priors) written in Go and run in
the browser as WebAssembly in a Web Worker – the server does not compute
anything.

### Default controls

| Action | Keyboard | Gamepad | Touch / mouse |
|---|---|---|---|
| Move cursor | Arrows, WASD | D-pad, left stick | – |
| Place stone | Space, Enter | A | tap / click |
| Pass | P | B | Pass button |
| Undo | U, Backspace | Back | Undo button |
| Hint | H | X | Hint button |
| Estimate territory | E | L3 | Estimate button |
| 2D / 3D | V | Y | 2D / 3D button |
| Rotate camera | Q / R, `,` / `.` | LB / RB | drag |
| Tilt camera | PgUp / PgDn | – | drag |
| Zoom | + / − | LT / RT | wheel, pinch |
| Reset camera | C | R3 | – |
| Coordinates, move numbers | O, N | – | Settings |
| Pause / menu | Esc, F10 | Start | Menu button |
| Help | F1, / | – | Help |
| Fullscreen | F, F11 | – | – |
| Music on/off | M | – | Settings |

All keys can be rebound in **Settings → Controls** (two keys per action).
In the arcade launcher, holding Esc returns to the launcher.

### Settings (stored in the browser)

| Tab | Options |
|---|---|
| Game | difficulty, board size, rules, your colour, AI speed, master quotes, confirm moves on touch screens, player name, reset campaign |
| Display | 2D/3D, theme (Lacquer, Ink, Jade, Sakura, Night, High contrast), accent colour, board wood (Kaya, Shin-kaya, Katsura, Bamboo, Ebony, Jade) or a custom board and line colour, stones (Classic, Yunzi, Jade, Glass, Ink), scenery (Japanese garden, Korean palace, Japanese castle, Chinese mountains, Japanese shrine, Dragon), coordinates, move numbers, hover stone, animations, opening film (always/once/never), FPS counter |
| Audio | music on/off, music and effects volume, mute, jukebox (every scenery has its own piece) |
| Controls | key bindings, gamepad on/off, reset |
| Language | English / Svenska, reset all settings |

## Configuration

Every option can be given four ways, later ones winning:

1. built-in defaults,
2. a JSON file passed with `-config FILE` (or `GRANDMASTERGO_CONFIG`),
3. environment variables `GRANDMASTERGO_<FLAG>` (`-data-dir` →
   `GRANDMASTERGO_DATA_DIR`),
4. command line flags.

```bash
./bin/grandmastergo -config configs/grandmastergo.json -print-config
```

prints the effective configuration; `-check-config` validates it and exits.
Unknown keys in the file are errors, so typos do not go unnoticed.
[`configs/grandmastergo.json`](../configs/grandmastergo.json) lists every key
with its default.

### Reference

| JSON key | Flag | Default | Meaning |
|---|---|---|---|
| `listen` | `-listen` | `0.0.0.0` | listen address (`127.0.0.1`, `::`, …) |
| `port` | `-port` | `8080` | TCP port |
| `dataDir` | `-data-dir` | `data` | where `scores.json` is kept |
| `logLevel` | `-log-level` | `info` | `debug`, `info`, `warn`, `error` |
| `logFormat` | `-log-format` | `text` | `text` or `json` |
| `trustProxyHeaders` | `-trust-proxy-headers` | `false` | trust `X-Forwarded-For` from any peer |
| `trustedProxies` | `-trusted-proxies` | – | networks whose `X-Forwarded-For` is trusted, e.g. `127.0.0.1/32,::1/128` |
| `frameAncestors` | `-frame-ancestors` | `'self'` | who may embed the game in a frame (CSP) |
| `maxBodyBytes` | `-max-body-bytes` | `16384` | largest request body |
| `tls.enabled` | `-tls` | `false` | serve HTTPS |
| `tls.certFile` | `-tls-cert` | – | certificate chain (PEM) |
| `tls.keyFile` | `-tls-key` | – | private key (PEM) |
| `tls.redirectHttpPort` | `-http-redirect-port` | `0` | plain HTTP port that redirects to HTTPS |
| `tls.acmeWebroot` | `-acme-webroot` | – | served at `/.well-known/acme-challenge/` on the redirect port |
| `tls.hstsMaxAge` | `-hsts-max-age` | `0` | HSTS max-age in seconds |
| `tls.minVersion` | `-tls-min-version` | `1.2` | `1.2` or `1.3` |
| `scores.enabled` | `-scores` | `true` | top-10 lists |
| `scores.maxEntries` | `-max-scores` | `10` | entries per difficulty |
| `scores.submitPerMinute` | `-score-rate` | `6` | submissions per minute per client |
| `game.defaultDifficulty` | `-difficulty` | `normal` | `super-easy`, `easy`, `normal`, `hard`, `super-hard`, `insane` |
| `game.boardSize` | `-board-size` | `19` | default board size, 5–25 |
| `game.rules` | `-rules` | `japanese` | `japanese`, `chinese`, `korean`, `aga`, `new-zealand`, `ing`, `tromp-taylor`, `stones` |
| `game.komi` | `-komi` | rule set's | default komi (`null`/empty: the rule set's) |
| `game.theme` | `-theme` | `lacquer` | `lacquer`, `ink`, `jade`, `sakura`, `night`, `contrast` |
| `game.boardWood` | `-board-wood` | `kaya` | `kaya`, `shin-kaya`, `katsura`, `bamboo`, `ebony`, `jade` |
| `game.stones` | `-stones` | `classic` | `classic`, `yunzi`, `jade`, `glass`, `ink` |
| `game.scenario` | `-scenario` | `auto` | `auto` (the master's own), `garden`, `korean`, `castle`, `chinese`, `japanese`, `dragon` |
| `game.view` | `-view` | `3d` | `2d` or `3d` |
| `game.language` | `-language` | `auto` | `auto` (browser), `en`, `sv` |
| `game.musicVolume` | `-music-volume` | `0.6` | default music volume 0–1 |
| `game.sfxVolume` | `-sfx-volume` | `0.8` | default effects volume 0–1 |
| `game.demoIdle` | `-demo-idle` | `90` | seconds on the title screen before the demo starts (0 = never) |
| `game.demo` | `-demo` | `false` | kiosk: start in demo mode and stay there |
| `game.skipIntro` | `-skip-intro` | `false` | skip the opening film |
| `game.unlockAll` | `-unlock-all` | `false` | every campaign master is available at once |
| `game.aiTimeScale` | `-ai-time-scale` | `1` | multiplies the AI's thinking time (0.25–4) |
| `game.exitUrl` | `-exit-url` | – | page the Exit button opens outside the arcade |
| `sandbox.enabled` | `-sandbox` | `true` | self-confinement (Linux) |
| `sandbox.strict` | `-sandbox-strict` | `false` | fail if a mechanism is unavailable |
| `sandbox.user` / `group` | `-user` / `-group` | `grandmastergo` | user to switch to when started as root |
| `sandbox.landlock` | `-landlock` | `true` | Landlock file and network rules |
| `sandbox.seccomp` | `-seccomp` | `true` | seccomp system call filter |
| `sandbox.noNewPrivs` | – | `true` | `PR_SET_NO_NEW_PRIVS` |
| `sandbox.dropCapabilities` | – | `true` | drop all capabilities after binding |
| `timeouts.readHeader` | – | `5s` | HTTP read header timeout |
| `timeouts.read` | `-read-timeout` | `15s` | HTTP read timeout |
| `timeouts.write` | `-write-timeout` | `30s` | HTTP write timeout |
| `timeouts.idle` | `-idle-timeout` | `2m` | keep-alive idle timeout |
| `timeouts.shutdown` | – | `10s` | graceful shutdown grace period |

Gameplay defaults (`game.*`) only seed a new player's settings; players can
change them in the game.

### Examples

Change the port:

```bash
./bin/grandmastergo -port 9090
```

```bash
GRANDMASTERGO_PORT=9090 ./bin/grandmastergo
```

HTTPS with a self-signed certificate:

```bash
scripts/gen-selfsigned.sh -o tls/grandmastergo
```

```bash
./bin/grandmastergo -tls -port 8443 -tls-cert tls/grandmastergo/fullchain.pem -tls-key tls/grandmastergo/privkey.pem
```

Import `tls/grandmastergo/ca.pem` into your browser or OS trust store to
avoid the warning. A running server re-reads its certificate on `SIGHUP`.
For Let's Encrypt see [INSTALL.md](INSTALL.md#lets-encrypt).

A club server – 13×13, Chinese rules, Swedish, 2D, no film:

```json
{
  "port": 8080,
  "game": { "boardSize": 13, "rules": "chinese", "language": "sv", "view": "2d", "skipIntro": true }
}
```

A kiosk on a 4K TV that plays demo games forever:

```bash
./bin/grandmastergo -demo -skip-intro -scenario dragon -music-volume 0.3
```

## Signals

| Signal | Effect |
|---|---|
| `SIGHUP` | reload the TLS certificate and key |
| `SIGINT`, `SIGTERM` | graceful shutdown (readiness goes to 503 first) |

## Development

```bash
make test
```

builds the WebAssembly engine and runs `go vet` (Linux, macOS and
js/wasm), the Go tests (rules, scoring, AI, score verification, server,
configuration, sandbox) and the Node tests (`node --test web/test/*.test.mjs`,
Node 20+: translations complete in both languages, the engine through
WebAssembly). The client is embedded at build time: rebuild after changing
files in `web/`.

`web/dev/` holds stand-alone test pages for the board renderers,
characters, scenery and audio; serve the `web/` directory with any static
server to use them (they are not embedded in the binary).
