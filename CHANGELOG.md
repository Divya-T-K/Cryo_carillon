# Changelog

## Final: testing and optimization
- Full 48-item QA checklist automated (startup, movement, carillon, both levels,
  fractures, restart and state resets, pause, mute, scaling, no external requests).
- Fixed: muting no longer leaves the background hum being rebuilt on restart or
  resume. No audio nodes are created while muted.
- Fixed: the win screen now has a visible Replay Level button (R also works).
- Fixed: holding a key into a wall no longer repeats the invalid-action sound
  rapidly.
- Fixed: particle damping now scales with delta time, so motion is identical at
  any frame rate.
- Optimized: the hover path search re-runs only when something relevant changes.
  Fracture countdowns are cached per turn. Expired effects are pruned in place,
  with no per-frame array allocation.

## Phase 5: visual, audio and UX polish
- Level select screen with a mini-map of each level. Pause menu, auto-pause when
  the tab is hidden.
- HUD pause and sound buttons, a reworked move counter, an objective strip, and
  fracture countdown dials.
- Unique bell silhouettes, rippling sound-wave rings, growing crack animations,
  ice shards, an iris-style gate opening, lighting and depth passes, cryo
  machinery, frost motes, an improved explorer sprite with footprints and frost
  breath.
- Ambient hum, a chord resolution sequence, click and invalid sounds, and a mute
  toggle.
- Distinct victory (aurora) and loss (spreading cracks) screens. The world
  freezes while paused and after a level ends.

## Phase 4: Level 2, "The Fractured Symphony"
- 14×9 two-lane vault, six bells, Gate 1 as the central passage, Gate 2 sealing
  the exit chamber.
- Lane-bound sequential chords (A > C > B, then C > B > A). The exit opens only
  after both gates.
- Dual-target HUD. Fracture timing tuned with the exhaustive solver.

## Level 1 rework: "The First Resonance"
- 12×8 tutorial room. Boards smaller than 24×13 are scaled to fit.
- 24 starting moves with a cap of 30. Six contextual tutorial tips. Level
  Complete screen with Continue.

## Phase 3: two-stage campaign
- Cycling fractures, multiple sequential chords and gates, stage flow,
  contextual tips.

## Phase 2: core mechanics
- Tuned bells A/B/C with Web Audio tones, exact-order chord validation, +3
  refunds, turn-based frost fractures, floating feedback, buffered input.

## Phase 1: foundation
- Title screen, frozen vault rendering, grid movement (keyboard and mouse), HUD,
  TITLE/PLAYING/WIN/LOSE states, responsive scaling.
