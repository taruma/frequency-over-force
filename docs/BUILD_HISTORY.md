# BUILD_HISTORY.md — Condensed Build History (Phases 1–13)

Every phase below shipped and passed its gates. This file keeps **what shipped** and **what was measured**; the original phase plans, gate wording and per-gate evidence (~74 KB) stay in git history:

```bash
git log --oneline -- BUILD_PHASES.md   # find the last revision of the full document
git show <commit>:BUILD_PHASES.md      # read it
```

Two facts held at every tick: `git status --porcelain` reported **zero** modifications in the three sibling reference repos, and **YouTube playback itself was never verified** (the embed mounts, reports ready and persists, but the video does not start in the in-app browser — re-check in a normal desktop browser).

---

## Phase 1 — Scaffold & static data compilation

- **Shipped:** Vite + React 19 + TypeScript + Tailwind scaffold; the pure `src/core` layer (Auteur Script `v0.4.0` parser, StageFlow score parser and frame engine, cue resolution, cross-links, dataset); `scripts/compile-fof.ts`, which emits `src/generated/fofDataset.json` and **fails the build** on an unbound cue.
- **Verified:** dataset of `108` cues, `123` Sub-States, `23` Macro-States, `6` blocks, `16` shots, `12` entities, `0` cues crossing a Sub-State. `tests/cue-binding.test.ts` (16 tests), `tests/stage-determinism.test.ts`, `tests/score-semantics.test.ts`, `tests/core-purity.test.ts`; typecheck and lint `0` errors.

## Phase 2 — Master clock, YouTube viewport & stage core

- **Shipped:** `MediaClockDriver` (`youtube` + `procedural`), the persistent DOM YouTube viewport, the React Three Fiber diorama, and the dual-tier frame loop.
- **Verified:** 39 clock/driver tests (extrapolation, drift bands, seek latch, same-call-stack seek anchoring, clamping at `68.5s`). `tests/zero-churn.test.ts` audited 6 `useFrame` callbacks, `0` violations. The container and `<iframe>` nodes stayed the **same objects** across camera modes and dock/float/hide, with exactly one iframe on the page. Paused and idle: `0` WebGL draws over 1.2s; playing: `9,558` draws over 1.5s. Pause unlocks orbit.

## Phase 3 — Script reader & multi-track cue timeline

- **Shipped:** collapsible Staging Macro-Blocks, the continuous `[EXECUTION]` Sub-State list, `findActiveCues(t)`, the timeline (5 cue tracks + 16 shot bands + 60fps playhead) and the pure auto-scroll yield policy.
- **Verified:** `tests/active-cues.test.ts` (11 tests) including the designed empty state across the whole cue-free tail. `tests/single-clock.test.ts` proves no second timer exists; measured rates `0.99 / 0.51 / 1.51` film-seconds per second at `1× / 0.5× / 1.5×`, and four rapid scrubs landed exactly on their targets. Auto-scroll yielded to manual scrolling (pane held at `509px` through 1.2s of playback) and resumed after the 2.5s window.

## Phase 4 — Pause playground & bidirectional cross-linking

- **Shipped:** active-cue inspector with play/loop-cue and `[` / `]` frame stepping, cue → 3D focus, entity → cue/script telemetry, Stage POV comparison.
- **Verified:** `tests/crosslink.test.ts` (14 tests). In the browser, paused at `11.99s`: clicking `mark` showed its telemetry, its 2 active cues, 40 outlined Sub-States and 40 ringed cue bars; a timeline click seeked and re-posed the stage in the **same read** (`0ms`); cue looping wrapped cleanly inside its window; three `]` steps advanced `11.99 → 12.09` in lockstep.

## Phase 5 — Performance hardening & first documentation

- **Verified:** full suite green, `tsc -b` and lint `0` errors, production build clean. Playing: `3,747` draw calls/s with the React HUD path at **9.5 Hz**; paused and idle: `0` draws, `0` DOM mutations, `0` timecode updates over 1.5s. A `0.0s → 68.5s` walkthrough at `1.5×` reached the cue-free tail's empty state and paused at the score ceiling. Keyboard shortcuts verified with real key presses.

## Phase 6 — Textured stage look

- **Shipped:** `src/stage/textured/` — seeded procedural textures, per-material merged geometry, textured props and costumed figures, offline IBL from three's bundled `RoomEnvironment`; independent **Stage** and **Figures** look toggles, persisted.
- **Verified:** 19 files / 161 tests; `tests/stage-look.test.ts`; the zero-churn audit now also covers `src/stage/textured/**`; the pointer contract and `0`-draw paused state survived; `81.2`–`97.2` draw calls per frame across the four look combinations; no network assets.

## Phase 7 — Motion language & design system (7A / 7B / 7C)

- **7A — token layer:** pure `src/design/` (palette, scales, motion), `tokens.generated.css` emitted by `scripts/emit-design-tokens.ts` and wired into `npm run compile`; durations `0 / 120 / 200 / 300 ms`, an `opacity / transform / colour` property policy, a three-keyframe allowlist, and `System / Full / Reduced` motion with `fof-motion-pref-v1`. Verified by `design-purity`, `design-tokens`, `scale-adoption`, `motion-policy` and `reduced-motion` tests (35 files / 269 tests).
- **7B — 2D ↔ 3D palette bridge:** the diorama reads the same palette as the HUD and never calls `getComputedStyle`. Verified by `palette-bridge` (8 tests) and `theming-no-dom` (5 tests); 37 files / 283 tests.
- **7C — visual refresh:** values approved before implementation; one elevation system, a rounded type ladder, retuned borders and cue colours, colour-only changes in 3D. Verified by `tests/contrast.test.ts` (text ≥ 4.5:1, identifying non-text ≥ 3:1, structural hairlines exempt), eight before/after captures, and a re-run of every 7A/7B gate (100 timecode updates over 10.29s, `0` long tasks).

## Phase 8 — HUD polish: reset-view default, simpler transport, corner resize

- **Shipped:** the app opens in the state `Reset view` produces (Free Orbit at the fixed front view); the Film & Diorama play panel with replay, speed popover, mute and one scrub track; corner resize for every window.
- **Verified:** 40 files / 306 tests, including `default-reset-view`, `hud-resize` (9), `transport-strip` (8) and `hud-window-controls`. In the browser: default view on load and after reload, all five transport controls, opposite-corner anchoring with 16:9 kept for the film, and persistence with `Reset HUD` restoring `film 320×212`, `timeline 760×230`.

## Phase 9 — Transport polish: stable width, single-line compact, scrubber dot

- **Shipped:** a corrected `calc()` in the container token plus a fixed-minimum speed trigger (the panel no longer changes width with the rate), a 32px compact panel that stays fully clickable, and a playhead dot on the scrub track.
- **Verified:** 40 files / 308 tests, including a new design-token guard against unspaced `calc()` operators. Measured: `560px` wide at `0.5×`, `1×` and `1.5×`; compact `560×32` with a `504px` clickable track.

## Phase 10 — View row on the play panel

- **Shipped:** one compact camera row docked above the play panel (and above the Timeline window in Details), a slimmed film header, and renumbered camera hotkeys. *Superseded by Phase 12.*
- **Verified:** 40 files / 312 tests; the row measured `338×28`, followed drags and resizes of its host, and stopped taking input while the host was hidden.

## Phase 11 — Window chrome: shared opacity slider & header reset

- **Shipped:** an opacity slider (40–100 %, step 10) and a Reset button in every window title bar, one shared opacity value owned by the app shell, and the removal of the per-window settings menu.
- **Verified:** 40 files / 310 tests. In the browser all four sliders moved together (100 → 70 → 60), a window's Reset restored only that window, and the value survived a reload.

## Phase 12 — Reset on `R` & the Film & Diorama film rectangle

- **Shipped:** `R` resets the view and `1` / `2` / `3` select Scripted / Free Orbit / Stage POV (`4` unbound); a second film rectangle for Film & Diorama — bottom-left, a quarter of the stage wide — persisted separately from the Details rectangle.
- **Verified:** hotkey and layout contracts in `keyboard-shortcuts` and `hud-layout`; moving or resetting the film in one view left the other untouched.

## Phase 13 — Stage camera monitor window

- **Shipped:** a second canvas that shows the stage camera's own view through the shared scene without re-evaluating the frame (`StageCamMonitorCanvas`, `StageCamViewRig`), a non-interactive scene mount, its own 16:9 window (`StageCamPanel`) with its own rectangle, `C` to toggle, mounted only in Film & Diorama while visible.
- **Verified:** 41 files / 325 tests, including `tests/stage-cam-monitor.test.ts`. Paired measurements while playing: diorama draw calls unchanged, monitor `+37–39` per frame (**+45 %** total), main-thread p50 `+2.8 ms` in two of three runs and `+0.6 ms` in the third, canvas pixels `+6.6 %`; paused and idle still `0` draws and `0` mutations. The GPU-side cost of the second context was not instrumented.

---

## Standing rules for new phases

1. Do not start the next phase until every gate of the current one passes.
2. Record the shipped result and the measurement here; keep plans and gate wording out of this file.
3. Re-run the read-only sibling check (`git status --porcelain` in `stageplay`, `Screenplay-Sync`, `ScriptFlow`) at every tick.
