# STAR DRIFT: Salvage Run

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/noaldi461-creator/star-drift-salvage-run/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/noaldi461-creator/star-drift-salvage-run/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A complete, original space exploration game for the make.fun bounty
**"Make the best space exploration game"**
([bounty page](https://make.fun/bounty/best-space-exploration-game-20261204-1200)).
$175 prize pool, 50 paid places, free entry. Deadline: **Mon 7 Dec 2026, 21:00 JST**
(12:00 UTC). No submission has been made from this build yet.

## How to play

You are a salvage pilot in a charted sector. You have **3 minutes** to earn
**1,500 credits** — then the sector clock runs out.

- Fly with **WASD / arrow keys** (inertia + drift — thrust is a decision,
  not a teleport). Hold the **mouse / touch** to steer toward the pointer.
- Hold **SPACE** for the **tractor beam**: it pulls nearby salvage toward
  your hull. Fly into it to collect.
- **Chart planets** (fly close, +100 cr each) and **scan anomalies**
  (+150 cr each). There are 6 planets, 3 stations, 3 anomalies.
- **Dock at a station (E)** to refuel, repair and buy upgrades: Ion Engine
  Mk II/III, Shield Plating, Cargo Magnet, Aux Fuel Tank. The sector clock
  pauses while docked — but your credits don't grow either.
- **Dodge asteroids** (−12 hull a hit) and **solar flares**: a warning sounds
  3 seconds before a burning band sweeps the sector (−9 hull/s inside it).
- **Fuel is the real boss.** Thrust burns it; salvage Fuel Cells (+4) and
  station refuels top it up. Empty tanks mean a stranded, failed run.
- **P** pause, **M** mute, **R** restart after a run ends. Best haul is saved
  in `localStorage`.

Win by reaching 1,500 cr before the clock ends. Lose by hull 0, fuel 0, or
time up short of the target.

## What makes it fun

- A real route-planning loop: fuel and the clock force you to choose —
  chase the far anomaly or bank the salvage nearby?
- Discoveries change the next move: charting a planet pays, and the dock
  shop turns credits into a faster, tougher, longer-legged ship.
- Feel: thrust with a visible flame and synthesized engine hum, tractor beam
  with a pull you can see, screen shake and debris bursts on impacts, a
  flare that fills the screen with warning light.
- Everything is original: hand-written art, names and sounds. No assets,
  no libraries, no network requests — the whole game is plain files under
  `game/` and runs offline in desktop Chrome.

## Files

| Path | Job |
| --- | --- |
| `main.ts` | Entry program (Node 22): copies `game/` + `screenshots/` to `/output` and writes `dossier.json` with the vendored library. Deterministic — two runs write identical bytes. |
| `vendor/makefun-game.ts` | The kit's library, copied unchanged (required by the rules). |
| `game/index.html` | The page shell: canvas, HUD, minimap, salvage log, screens. |
| `game/src/config.js` | All tuning, planet/station names, shop, flare schedule. |
| `game/src/random.js` | Seeded RNG — the sector is charted the same way every run. |
| `game/src/audio.js` | Synthesized WebAudio SFX (no audio files), with mute. |
| `game/src/input.js` | Keyboard / mouse / touch input. |
| `game/src/world.js` | Sector generation, asteroids, salvage, flares, discoveries. |
| `game/src/render.js` | Parallax starfield, planets, ship, particles, minimap. |
| `game/src/ui.js` | DOM HUD, log, title / shop / pause / game-over screens. |
| `game/src/main.js` | Game loop, ship physics, tractor beam, docking, win/lose. |
| `screenshots/` | 4 real renders (1280×720 JPEG): cover `1-play.jpg`, `2-start.jpg`, `3-dock.jpg`, `4-end.jpg`. |
| `serve.ts` | Tiny static server for local play-testing (`node serve.ts`, then http://localhost:8080). |
| `LICENSE` | MIT (OSI-approved). |

## Play it locally

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

Open http://localhost:8080 in desktop Chrome, click **LAUNCH** (or press
Enter). No build step, no network requests.

## Build the dossier (what the grader runs)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Writes `out/dossier.json`. Verified: builds clean, and two runs produce
byte-identical output (sha256 `65c87cbe…` in the test run).

## Rules that shaped this entry (from the kit's RULES.txt)

- **Deliverables:** `main.ts` at the repo root, `vendor/makefun-game.ts`
  unchanged, `game/` as static files with `game/index.html` (≤ 1 MiB),
  3–4 screenshots in `screenshots/` (each ≤ 256 KiB, long side ≤ 1280,
  short side ≥ 480), an OSI-approved `LICENSE`, plus the agent transcripts
  (bundled separately at submission).
- **No network:** every script, image, sound and font the game loads is a
  file under `game/` or a `data:` URI. This game loads nothing but its own
  local ES modules. No `eval`, no `new Function`, no service worker, no
  cookies — it also runs under makefun.gg's hosting content policy.
- **Judge:** an AI judge compares entries two at a time from the screenshots
  and a source outline. Criteria, most important first: (1) a complete space
  game shown in screenshots — ship, planets/sites, a resource figure, a log
  of what was found; (2) fun and depth — fuel/time routing decisions,
  discoveries; (3) feel and polish; (4) look and originality; (5) source
  split into files with one clear job each. This entry is built for all five:
  the HUD shows credits/fuel/hull/timer, the log records every find, the
  source is split by job with descriptive names.
- **Screenshots are the entry's face:** the judge sees them mostly through a
  contact sheet, so each one is framed to read at a glance — the cover shows
  a ringed planet, the ship, the minimap, the resource bars and the log.
- **Limits:** at most 10 submissions a day, 20 in total; the last submission
  before the deadline is the final entry. One account per person.
- **Submission (not done by this build):** create a public GitHub repo under
  the entrant's own account (created after the competition opened,
  2026-12-04T12:00Z), push this tree, bundle the agent transcripts with the
  kit CLI, and submit repo URL + commit sha + bundle before the deadline.
  The repo owner must be the account's linked GitHub login, or the commit
  must carry `.makefun/owner.json` naming one of the account's wallets.
