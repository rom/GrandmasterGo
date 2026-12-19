# Grandmaster Go – design

## Vision

Go is the oldest board game still played in its original form, and it is
played on a wooden board in a quiet room. Grandmaster Go keeps that calm –
the click of a slate stone on kaya wood – and wraps it in the world the
game grew up in: Japanese gardens and castles, Korean palaces, Chinese
mountain pavilions, shrine signboards in three scripts, and at the end, a
dragon. The player travels through that world by beating six masters, each
a character with a face, a voice in speech bubbles, a style of play, a
place and a piece of music.

Principles:

1. **The game is real Go.** Every common rule set, board sizes from 5×5 to
   25×25, handicaps, correct ko and superko, honest scoring with a counting
   phase. Nothing about the fantasy changes the rules.
2. **The board comes first.** Scenery dims and calms down while a game is
   played; characters react but never cover the board; every effect can be
   turned off.
3. **Everything is made here.** No stock images, no sample libraries, no
   CDN: characters, backgrounds and the board are drawn with SVG, canvas and
   WebGL; the music is composed and synthesized in the browser. The whole
   game is one binary of about 12 MB.
4. **Same quality from a phone to a 4K TV.** Vector art and procedural
   textures are sharp at any resolution.

## The masters (campaign)

| # | Master | From | Level | Board | Scenery | Style |
|---|---|---|---|---|---|---|
| 1 | Haru 春 | Japan | super easy | 9×9 | Japanese garden in spring | a cheerful temple novice; plays by feel |
| 2 | Min-ji 선 | Korea | easy | 9×9 | Korean palace courtyard with 바둑 signboards | a quick, fighting student of a Seoul baduk school |
| 3 | Akane 紅 | Japan | normal | 13×13 | Japanese castle at dusk | a samurai-born strategist; solid shape |
| 4 | Wei 道 | China | hard | 13×13 | Chinese mountain pavilion with 围棋 lanterns | a scholar of the classics; balance and influence |
| 5 | Kage 影 | Japan | super hard | 19×19 | Shinto shrine at night | a masked ronin; deep reading, severe attacks |
| 6 | Ryūjin 龍神 | – | insane | 19×19 | the dragon's storm | the dragon god of the sea; plays like the tide |

Masters are unlocked in order (`-unlock-all` opens all). Each match opens
with a short film – the scenery, the master's entrance, a bow and a
greeting – and a won match ends with a victory scene and the next master's
silhouette. Beating Ryūjin plays the finale. Films are skippable with any
key, tap or button.

During play the master reacts: a nod when placing a stone, surprise when
captured, satisfaction when capturing, worry when behind, a deep bow when
resigning. Short quotes appear in speech bubbles (switchable).

## Characters

Each master is a hand-authored vector illustration (`characters-<id>.js`)
of a few hundred shaded shapes: layered clothing with patterns (kimono
crests, hanbok gradients, scholar robes, ronin armour, dragon scales),
hair with strands and highlights, faces with soft shading. The drawing is
split into rig groups – body, torso, head, arms, hands, eyes, brows,
mouth – animated by one shared loop:

- idle: breathing, weight shift, blinking with random timing, eye
  saccades and gaze towards the last move;
- expressions (neutral, happy, surprised, worried, angry, smug, sad,
  thinking) blend eye, brow and mouth shapes generated as live paths;
- talking: lip-flap synchronized with the speech bubble;
- actions: picking a stone from the bowl and placing it, bowing,
  thinking with hand to chin, celebrating, despairing.

Two framings exist: *portrait* (HUD panels, dialogs) and *full* (films,
campaign cards).

## Scenery

Six animated paintings in a 1920×1080 design space, scaled to cover the
screen with parallax layers: distant mountains or skies, architecture,
foreground plants, and canvas layers for particles and creatures – sakura
petals, koi, fireflies, lanterns swaying, snow, rain and lightning, and the
dragon coiling through the clouds. The *signs* the brief asks for are part
of the scenes: Japanese temple and shrine plaques (囲碁, 神社, 庭), Korean
signboards in Hangul (바둑, 기원), and Chinese lanterns and couplets
(围棋, 龍). Calligraphy uses subsetted brush fonts for each script.

Scenery reacts to the game (`pulse`): a capture sends a gust of petals or a
flash of lightning; the dragon stirs as the endgame nears. While a game is
on, `setFocus(true)` dims and slows the scene.

## The board

**2D** (canvas): a flat, crisp board for small screens and purists – wood
texture, lines, star points, coordinates, stones with subtle gradients
(slate black, clamshell white with its stripes), last-move marker, move
numbers, territory and estimate overlays.

**3D** (three.js): a thick kaya goban on legs with procedural wood grain,
stone bowls (go-ke) with lids and loose stones, on tatami with soft
lighting and shadows. Stones are physically based (slate, clamshell, yunzi,
jade, glass), drop with a small bounce and a click, and captured stones
lift away into the bowl. The camera orbits, tilts and zooms; picking is a
ray cast onto the board plane.

Both renderers take the same view model, so switching (V) is instant and
the game state is untouched.

## Music and sound

Each scenario has its own piece, composed as data (scales, motifs,
instrument parts) and played by a look-ahead sequencer: pentatonic and
modal scales (Japanese in/yo, Korean pyeongjo, Chinese gong/shang modes),
plucked strings modelled by Karplus–Strong synthesis (koto, gayageum,
guzheng), breathy flutes (shakuhachi, daegeum, dizi), temple bells, taiko
and janggu drums, gongs. The music's intensity follows the game – sparser in
the opening, more drums in fights and in the endgame. Menu, intro, victory,
defeat and demo themes complete the set.

Sound effects are synthesized too: stone on wood (with variations by board
and stone type), captures, atari warnings, pass, illegal move, gong for the
end of a game, UI clicks. Music ducks under speech and films.

## Interface

- Title: calligraphic logo, the scene of the last master reached, menu.
- Campaign: six cards with the masters' portraits, locked ones in
  silhouette.
- HUD: a panel per player (portrait or stone, name, captures, status), a
  top bar (move number, rules, komi, handicap) and an action bar (pass,
  undo, hint, estimate, 2D/3D, menu) that becomes a bottom bar on phones.
- Counting: dead stones are greyed and crossed, territory is marked, a
  score table explains the result.
- Help: the full manual with diagrams – basics, capturing, ko, life and
  death, scoring systems, the rule sets, the game modes, controls, tips and
  proverbs – in English and Swedish.

Themes (Lacquer, Ink, Jade, Sakura, Night, High contrast) recolour the
interface; board wood, stone sets, a custom board and line colour, the
accent colour and the scenery are separate choices.

## Scoring the top 10

Only wins against a master count. Points reward harder levels, bigger
boards and bigger margins, and adjust for handicap:

```
points = (1000 + 10 · min(margin, 120)) · weight · sizeFactor · handicapFactor
weight          = 1, 2, 4, 7, 11, 16   (super easy … insane)
sizeFactor      = 0.35 + 0.65 · n² / 361
handicapFactor  = 1 / (1 + 0.25 h)     if the player received h stones (Black)
                  1.05 + 0.2 h         if the player gave h stones (White)
margin          = 30                   when the master resigned
```

Examples: a 10.5-point win on 19×19 at *normal* scores 4 420; the same on
9×9 at *super easy* scores about 480; beating Ryūjin by resignation scores
20 800. The server recomputes this from the replayed game, so the client
cannot claim more than the game shows.

## Demo mode

After `demoIdle` seconds on the title screen (or with `-demo`), two random
masters play a game on a random board and rule set, in a random scenery,
with the camera slowly orbiting in 3D and a banner explaining what is going
on. Any input returns to the title. With `-demo` the game is a kiosk: it
plays one demo game after another.

## Accessibility

- Every action is reachable by keyboard and gamepad, and keys are
  rebindable.
- High-contrast theme, coordinates and move numbers; illegal moves are
  explained in text.
- `prefers-reduced-motion` and the *animations* setting turn off films,
  particles and camera motion.
- Screen-reader labels on all buttons; speech bubbles are `aria-live`.
