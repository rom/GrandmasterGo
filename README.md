# Grandmaster Go

**The ancient game of Go – Baduk, Weiqi – with masters, dragons and castles.**

Play real Go in the browser against six masters from Japan, Korea and China,
from a cheerful temple novice to Ryūjin, the dragon god of the sea. Every
master has a face, a voice in speech bubbles, a home – a cherry-blossom
garden, a Korean palace, a castle at dusk, a Chinese pavilion, a shrine at
night, a dragon's storm – and their own music. The board is a kaya goban in
2D or 3D. Everything – characters, scenery, board, music and sound – is
made by the game itself: no image, audio or font is fetched from anywhere
else.

![Title screen](docs/images/title.jpg)

| 3D board, the shrine at night | 2D board, the Chinese pavilion |
|---|---|
| ![3D game against Kage](docs/images/game-3d.jpg) | ![2D game against Wei](docs/images/game-2d.jpg) |

## Features

- **Real Go.** Board sizes 5×5 to 25×25 (9, 13, 19 standard); Japanese,
  Korean, Chinese, AGA, New Zealand, Ing, Tromp–Taylor and stone-counting
  rules, or your own mix of scoring (territory / area / stones), ko rule
  (simple, positional or situational superko), suicide and komi; handicap
  stones with compensation; a counting phase with dead-stone marking.
- **A real opponent.** A Monte-Carlo tree search AI written in Go, compiled
  to WebAssembly and run in a Web Worker in your browser, at six levels:
  *super easy, easy, normal, hard, super hard, insane*. Hints, a territory
  estimate and undo are one key away.
- **Six masters** – hand-drawn, rigged vector characters that breathe,
  blink, follow the stones with their eyes, react to captures, talk, bow,
  celebrate and despair – and **film sequences**: an opening film, an intro
  for every match, victory and defeat scenes and a finale.
- **Six animated sceneries**: Japanese garden, Korean palace with 바둑
  signboards, Japanese castle, Chinese pavilion with 围棋 lanterns, Shinto
  shrine with 囲碁 / 神社 plaques, and the dragon – with petals, koi,
  fireflies, lanterns, snow, lightning, and reactions to the game.
- **Music for every level** – koto, gayageum, guzheng, shakuhachi, dizi,
  taiko and gongs, synthesized live with the Web Audio API and growing more
  intense as the game heats up – and **sound effects** from slate on kaya to
  the gong at the end.
- **Campaign, free play, two players on one device, demo mode** (attract
  mode after a minute on the title screen, or a kiosk with `-demo`), a
  verified **Top 10** per difficulty, SGF export.
- **Settings** for everything: keys (two per action), gamepad, themes,
  accent colour, board wood or a custom board and line colour, stone sets,
  scenery, 2D/3D, coordinates, move numbers, animations, volumes.
- **Online help** – the full manual with diagrams – and the whole game in
  **English and Swedish**, switched with the flags on the title screen, in
  the pause menu or in Settings.
- **Responsive**: phones (portrait and landscape), tablets, desktops and 4K
  TVs; mouse, touch, keyboard and gamepad.
- **One static Go binary** (~12 MB) with the client embedded, configured by
  flags, environment or a JSON file; HTTPS with self-signed or Let's Encrypt
  certificates; **hardened** with Landlock, seccomp, dropped capabilities,
  systemd sandboxing, SELinux and AppArmor policies, a strict CSP and
  server-side replay verification of every top-10 entry.
- Fits into the **[arcade launcher](https://github.com/rom/arcadelauncher)**:
  starts with its arguments, reports scores, pauses when hidden and exits
  back to the launcher.

## Screenshots

| The masters |
|---|
| ![Haru, Min-ji, Akane, Wei, Kage and Ryūjin](docs/images/masters.jpg) |

| The sceneries |
|---|
| ![Garden, Korean palace, castle, Chinese pavilion, shrine, dragon](docs/images/scenery.jpg) |

| Path of the Masters | A match intro |
|---|---|
| ![Campaign](docs/images/campaign.jpg) | ![Ryūjin's entrance](docs/images/film-ryujin.jpg) |

| Territory estimate | Online help |
|---|---|
| ![Estimate](docs/images/estimate.jpg) | ![Help](docs/images/help.jpg) |

| Settings | På svenska |
|---|---|
| ![Settings](docs/images/settings.jpg) | ![Swedish title screen](docs/images/title-sv.jpg) |

| Phone | 4K TV |
|---|---|
| ![Phone](docs/images/phone-game.jpg) | ![4K](docs/images/tv-4k.jpg) |

(Screenshots are taken with `make screenshots` in headless Chromium with
software rendering.)

## Quick start

Needs Go 1.24 or newer – nothing else.

```bash
make build
```

```bash
./bin/grandmastergo -port 8080 -data-dir data
```

Open <http://localhost:8080/>. Change the port with `-port`, or put every
option in a file:

```bash
./bin/grandmastergo -config configs/grandmastergo.json
```

`./bin/grandmastergo -help` lists all options; `-print-config` shows the
effective configuration.

## Documentation

| Document | Contents |
|---|---|
| [docs/USAGE.md](docs/USAGE.md) | playing, controls, rules, levels, every configuration option |
| [docs/INSTALL.md](docs/INSTALL.md) | building, installing as a hardened systemd service, TLS (self-signed, Let's Encrypt), reverse proxies |
| [docs/DESIGN.md](docs/DESIGN.md) | game design: masters, characters, scenery, music, interface, scoring |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | engine, AI, WebAssembly bridge, server, client modules |
| [docs/SECURITY.md](docs/SECURITY.md) | browser, HTTP, process sandbox, systemd, SELinux and AppArmor hardening |
| [docs/ARCADE.md](docs/ARCADE.md) | running inside the arcade launcher |

## Development

```bash
make test
```

runs `go vet`, the Go tests (rules, ko, scoring, AI, score verification,
server, configuration, sandbox) and the Node tests (translations, engine
through WebAssembly). `web/dev/` has stand-alone pages for the board
renderers, the characters and films, the scenery and the audio engine.

## Licenses

Code: see [LICENSE](LICENSE). Bundled third-party files keep their own
licenses: three.js (MIT, `web/vendor/three/LICENSE`) and the subsetted
fonts Cinzel, Yuji Syuku, Ma Shan Zheng and Nanum Brush Script (SIL Open
Font License, `web/fonts/LICENSES.txt`).
