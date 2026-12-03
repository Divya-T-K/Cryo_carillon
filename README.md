# Cryo Carillon

A 2D survival puzzle set inside frozen cryogenic storage vaults. Strike tuned
bells in exact chord order to open acoustic gates, all on a strict move budget.
Only exact chords give moves back. Brittle frost fractures crack open and
refreeze on a fixed, deterministic schedule.

Everything (art, animation and sound) is generated at runtime with HTML5 Canvas
and the Web Audio API. There are no images, audio files, fonts or libraries.

## Play

1. Open `index.html` in Chrome or Edge (double-click it). No server, install
   or internet connection is needed.
2. Click or press a key once to turn on sound (browsers require an interaction
   before audio can play).

## Levels

| # | Name | Grid | Moves (max) | Chords | Fractures |
|---|------|------|-------------|--------|-----------|
| 1 | The First Resonance (tutorial) | 12×8 | 24 (30) | A > B > C opens the exit gate | cycle after 8 turns, 3-turn warning |
| 2 | The Fractured Symphony | 14×9 | 30 (36) | North lane A > C > B opens Gate 1, south lane C > B > A opens Gate 2. The exit opens after both. | cycle after 6 turns, 2-turn warning |

Each correct chord refunds +3 moves, never above the level's maximum. A wrong
bell resets the current chord, and the move it cost is not refunded. In Level 2
only the active lane's bells count toward the chord.

## Controls

| Action | Keyboard | Mouse |
|---|---|---|
| Move one tile | WASD / arrow keys (hold to keep walking) | Click a tile to walk there |
| Strike a bell | E (when standing next to it) | Click a bell to walk over and strike it |
| Pause / resume | P or Esc | Pause button (HUD) |
| Mute / unmute | M | Speaker button (HUD) |
| Restart level | R (also on the win and lose screens) | Restart / Replay / Retry buttons |
| Confirm / continue / retry | Enter or Space | On-screen buttons |
| Pick a level | 1 or 2 (title or level select) | Level cards |
| Back to title | Esc (menus and result screens) | Title button |

## Rules at a glance

- Each step costs one move. Bumping into a wall or sealed gate costs nothing.
  There is no diagonal movement.
- Striking a bell costs one move and one turn, and the bell must be orthogonally
  adjacent.
- A turn is any completed step or strike. Fractures advance by turns, not by
  real time.
- A fracture counts down while warning (red tiles with a number), then breaks.
  Standing on, or stepping onto, broken ice loses the level. It refreezes later.
- You lose when moves reach zero before you reach the exit, or when you are
  caught on broken ice.

## Folder contents

```
cryo-carillon/
├── index.html                  the complete game (single self-contained file)
├── README.md                   this file
├── CHANGELOG.md                development history, phase by phase
├── package.json                dev scripts for the optional QA tools
├── tools/
│   └── solve-levels.js         exhaustive solver: proves each level is winnable and
│                               reports the minimum move budget
└── tests/
    └── qa-checklist.test.js    automated checklist (48 checks) in headless Chromium
```

Only `index.html` is needed to play. Everything else is for development.

## Optional: run the QA tools

Requires Node.js 18+.

```bash
npm install
npx playwright install chromium
npm test            # runs the solver, then the full QA checklist
npm run solve       # solver only
```

Expected output: each level's shortest win and minimum budget (Level 1: 15 of
24, Level 2: 24 of 30), then `ALL CHECKS PASSED`.

## Editing levels

Levels live in the `LEVELS` array near the top of the script in `index.html`.
Each level is a text map plus config (`moveBudget`, `maxMoves`, `chords`,
`fractures`). The tile legend and config options are documented in the comments
above `TILE_DEFS` and `LEVELS`. After editing, run `npm run solve` to confirm
the level is still winnable within its budget.

## Known limitations

- In very small windows the game scales down with it, so HUD text gets small. A
  window at least 800 px wide is recommended.
- Touch input supports tap-to-move and tap-to-strike, but there is no on-screen
  D-pad.
- Progress is not saved between sessions.
- Audio starts only after the first click or key press, which is a browser rule.
  If Web Audio isn't available, the game runs silently.
- There is no "wait" key. Stepping back and forth to time the ice costs moves,
  by design.
- `window.__cryo` is a debug handle used by the tests. It is harmless and can be
  removed before publishing.
