# ARCHITECTURE.md — Frequency Over Force Architecture

How the observatory is put together: the layering, the single clock, the two-tier frame engine, the pure core, the compiled dataset, and the audits that hold each invariant in place. Product behaviour lives in [`UI_PHILOSOPHY.md`](UI_PHILOSOPHY.md); the data contract lives in [`SPEC.md`](SPEC.md).

---

## 1. Layering

```text
src/core, src/design      pure TypeScript — no React, DOM, three or browser globals
        |
src/media, src/hooks      the master clock and the frame loops (React hooks, refs, drivers)
        |
src/stage, src/ui         React Three Fiber diorama and the DOM HUD
```

Nothing below `src/core` / `src/design` may import from the layers above them. Both pure layers are unit-tested under Node, and `tests/core-purity.test.ts` / `tests/design-purity.test.ts` fail the build if a React, `three`, `window` or `document` reference appears in them.

## 2. Directory map

| Path | Ownership and rules |
| :-- | :-- |
| `src/core/stage/` | StageFlow core ported from `stageplay`: `scoreParser`, `frameEngine` (`computeStageFrame(t, score)`), shot/entity/camera/DoF evaluators, `cameraTargetResolver`, `sphericalMath`, `opticsMath`, `schema/scoreSchemaTypes`. `types.ts` still carries some StageFlow editor and library types that no module in this app consumes. |
| `src/core/script/` | ScriptFlow `v0.4.0` parser and types, ported verbatim: Macro-Block / Macro-State / Sub-State, clause kinds, dialogue parts. |
| `src/core/dataset/` | Build-time compilation: `buildDataset`, `scriptModel`, `cueBinding`, `crossLinks`, and the `FofDataset` shape in `types.ts`. |
| `src/core/cues/` | Active-cue resolution (`activeCues.ts`) and Sub-State segmentation (`scriptSegments.ts`). |
| `src/core/crosslink/` | Lookups between entities, cues, Sub-States and shots, plus entity telemetry. |
| `src/media/` | `MediaClockDriver` contract (`mediaTypes.ts`), the YouTube and procedural drivers, and pure clock maths (`youtubeClockMath.ts`). There is no HTML5 `<video>` driver. |
| `src/hooks/` | `useMediaClock`, `useStageFrameLoop`, `usePlayheadLoop`, `useKeyboardShortcuts`. |
| `src/design/` | Pure design layer: `palette.ts`, `scales.ts`, `motion.ts`, the CSS renderer `css.ts`, and the emitted `tokens.generated.css`. |
| `src/stage/` | The R3F diorama: scene, rigs, picking, hover channel, sync gate, the textured look under `textured/`, and the stage-camera monitor canvas. |
| `src/ui/` | HUD windows, layout store (`hudLayout.ts`), view mode, look and motion preferences, formatting and icons. |
| `src/app/ObservatoryApp.tsx` | The app shell: owns the driver, the loops, the shared opacity, the selection and the window arrangement. |
| `src/generated/` | `fofDataset.json`, emitted by `npm run compile`; never hand-edited. |
| `data/source/` | The three vendored source assets, each named for the tool it came from: `scriptflow_frequency-over-force.json` (ScriptFlow script library), `sceneflow_frequency-over-force.json` (SceneFlow cue file), `stageflow_frequency-over-force.yaml` (StageFlow YAML score). |
| `scripts/` | `compile-fof.ts` (dataset) and `emit-design-tokens.ts` (design CSS). |
| `tests/` | Vitest suites plus the Node-only helpers in `tests/helpers/`. |

## 3. The single master clock

`MediaClockDriver` (`src/media/mediaTypes.ts`) is the only time source. `useMediaClock` creates the driver **once**; camera mode, window layout and selection never recreate it, so the YouTube `<iframe>` is never remounted and audio and clock continuity survive every transition.

- **Sources:** `youtube` (IFrame API) and `procedural` (`performance.now()`, for offline and headless verification). Append `?clock=procedural` to force it; the YouTube embed then never mounts.
- **Extrapolation:** `getCurrentTime()` is frame-accurate at 60fps, drift-corrected against the player, with a rate cap and a buffering freeze.
- **Seeks:** `seek()` anchors the clock synchronously in the same call stack, so a scrub, a cue click and a frame step move the stage with `0ms` latency and no rubber-banding.
- **Ceiling:** the score duration is `68.5s` while YouTube reports a `69s` container; seeks clamp to `68.5` and playback pauses at the ceiling.
- **Errors:** `MediaPlayerError` surfaces real player error events to the HUD. `?playerError=<code>` previews that state without a live failure. Silent stalls (buffering back to unstarted with no error code) are not surfaced.

Every consumer reads this one driver: the stage loop, the timeline playhead, active cues and the script reader. `tests/single-clock.test.ts` fails if a second timer or an independent time source appears.

## 4. Two-tier frame engine

`useStageFrameLoop` (`src/hooks/useStageFrameLoop.ts`) splits the work by cadence.

- **Tier 1 — 60fps, imperative.** `evaluateTick60fps()` calls `computeStageFrame` and mutates `frameRef`. The stage rigs and the timeline playhead write Three.js transforms and DOM transforms directly. No React state is touched per frame and the hot path allocates nothing.
- **Tier 2 — ~10Hz, React.** `uiSnapshot` publishes `{ timestampSec, frame, liveViewportPose }` every `UI_SYNC_INTERVAL_MS` (`95ms`) during continuous playback, and **immediately** on shot cuts, entity-cue boundaries, pause and manual seeks. Free-orbit telemetry is throttled separately (`ORBIT_SYNC_INTERVAL_MS` `80ms`, with a trailing flush so the resting pose always lands).
- **Idle reuse.** `canReuseIdleStageFrame()` reuses the previous frame while paused with an unchanged timestamp, score and no pending seek, so a demand-mode canvas costs nothing.
- **Render loop.** `frameloop` is `always` while playing and `demand` while paused; frames are invalidated only by orbit drag, pointer interaction, scrub or frame step, resize, or a camera-mode change.
- **Stage camera monitor.** The second canvas (`StageCamMonitorCanvas`) never evaluates the frame: it reads the shared frame through the allocation-free sync gate, so the evaluator and the clock stay single-instance.

## 5. The pure core

### 5.1 Stage evaluation

`computeStageFrame(t, score)` is stateless and deterministic: the same `t` produces the same frame whether scrubbed forward, backward or re-evaluated. It needs the whole score — the `16` shots, the `23` `blocking` segments, the single `observer_shots` spline, the `12` entities and the camera optics.

Pinned semantics (see `SPEC.md` §5.4):

- Blocking gaps **hold the last finished pose**, and the frame is labelled with a synthetic `hold:<cueId>` cue.
- Entity `position` is the **base**, not the centre: sub-anchors resolve to `position.y + height × ratio`.
- Entity-relative `target` / `focus` anchors (`"mark.chest"`, `["lamp", "robert.chest"]`, `"metronome"`) resolve through `cameraTargetResolver`.

### 5.2 Script model

The two ScriptFlow parts are merged into one continuous timeline: `P1` then `P2`, never array order. Each part carries its Macro-Blocks, Macro-States and Sub-States with deterministic IDs (`P1.B1`, `P1.S3`, `P1.S3.2`) and absolute character offsets into the part's normalized `rawText`. Part 2 has no `[AESTHETIC]` or `[OPENING]` block; nothing is synthesized.

### 5.3 Cues

A cue window is **inclusive on both ends** (`t >= start && t <= end`). `findActiveCues(cues, t, options)` returns the active set in the dataset's canonical order, optionally filtered by type. `applyTimingOffsets` is **off by default**: the observatory inspects raw windows, because the SceneFlow lead/lag settings would widen every cue and push the last one into the fade-and-title tail (`SPEC.md` §5.3 item 4, still open).

### 5.4 Cross-links

Cross-references are derived at compile time, never authored by hand:

| From | To | How |
| :-- | :-- | :-- |
| Cue | Sub-State(s) | `subStateId`, `subStateIds`, `localStart` / `localEnd`, `crossesSubState` from the bound text span |
| Cue | Shot(s) | `shotIds` by **time overlap** — the `10` `shot` cues are script camera descriptions, not the `16` coverage cuts |
| Cue | Entities | `entityIds` from the entity names mentioned in the cue text |
| Shot | Cues / Sub-States / entities | `cueIds`, `subStateIds`, `entityIds`, `highlightedEntityIds` lifted from the score |
| Entity | Cues / shots | `cueIds`, `shotIds` |

`src/core/crosslink/` exposes the lookups (`findActiveCuesForEntity`, `findCuesForSubState`, `cueLoopWindow`, `cameraSlotOfSubState`, `resolveCueFocus`, `resolveEntityFocus`) and `buildEntityTelemetry`.

## 6. Dataset pipeline

```text
data/source/*.json + *.yaml
        |  npm run compile  (scripts/compile-fof.ts)
        v
src/generated/fofDataset.json   +   src/design/tokens.generated.css
        |                              (scripts/emit-design-tokens.ts)
        v
src/generated/index.ts  ->  the app
```

- **Sources:** the ScriptFlow script library (`scriptflow_frequency-over-force.json`), the SceneFlow cue file (`sceneflow_frequency-over-force.json`) and the StageFlow YAML score (`stageflow_frequency-over-force.yaml`), all vendored under `data/source/`. The vendored filenames carry the tool prefix; the sibling-repo originals keep their own names (`docs/SPEC.md` §2.1).
- **Output:** one versioned `FofDataset` — `film`, `parts`, `cues` (sorted by `startTime`, then legacy offset), `cueSettings` (the verbatim SceneFlow lead/lag block), `shots`, `entities`, the **fully normalized score** (no YAML is parsed at runtime) and `stats`.
- **Binding algorithm** (`SPEC.md` §3.2): split cues by the legacy `PART II` offset `6052`, walk each part with a monotonic cursor and take the first occurrence of `selectedText`, then map the matched span onto the Sub-State(s) it overlaps. All `108` cues bind with zero fallbacks and zero cross-boundary spans; an unbound cue **fails the build**.
- **Freshness:** `tests/dataset-freshness.test.ts` and `tests/design-tokens.test.ts` require the committed generated files to be byte-identical to a fresh emit.

## 7. Design layer

`src/design/` is the single source for visual values, and it is pure.

- `palette.ts` — `SEMANTIC_COLORS`, `THEME_COLORS`, `TAILWIND_COLOR_ALIASES`, and the diorama tones `DIORAMA_COLORS` / `DIORAMA_OPACITIES`.
- `scales.ts` — type steps, spacing, containers, radii, elevation, tracking.
- `motion.ts` — durations, easings, the animatable-property allowlist, the keyframe allowlist and the reduced-motion resolver.
- `css.ts` — renders the semantic `:root` block and the Tailwind `@theme` block into `tokens.generated.css`, which `src/index.css` imports.

The 2D HUD and the 3D stage consume the same palette, so a refresh cannot move one without the other. The stage never calls `getComputedStyle`, so the first frame is already themed and headless tests stay valid. Only the light theme is selected; the `warm` and `dark` diorama branches exist as explicit literals and are never chosen.

## 8. Invariants and the audits that hold them

| Invariant | Enforced by |
| :-- | :-- |
| `src/core` is pure | `tests/core-purity.test.ts` |
| `src/design` is pure | `tests/design-purity.test.ts` |
| No per-frame React state, no per-frame allocation | `tests/zero-churn.test.ts` (scans every `useFrame` callback under `src/stage` and `src/hooks`) |
| One clock, no second timer | `tests/single-clock.test.ts` |
| The film host is never unmounted or given transport of its own | `tests/film-host-wiring.test.ts` |
| Generated dataset and design CSS are current | `tests/dataset-freshness.test.ts`, `tests/design-tokens.test.ts` |
| No literal design value outside `src/design` | `tests/scale-adoption.test.ts` |
| Motion stays on the allowed properties and keyframes | `tests/motion-policy.test.ts`, `tests/reduced-motion.test.tsx` |
| Contrast floors (text ≥ 4.5:1, identifying non-text ≥ 3:1) | `tests/contrast.test.ts` |
| The stage reads no DOM for theming; palette parity | `tests/theming-no-dom.test.ts`, `tests/palette-bridge.test.ts` |
| Stage frames are deterministic; score semantics are pinned | `tests/stage-determinism.test.ts`, `tests/score-semantics.test.ts` |
| All `108` cues bind by the documented algorithm | `tests/cue-binding.test.ts` |
| Active cues and cross-links resolve correctly | `tests/active-cues.test.ts`, `tests/crosslink.test.ts` |
| HUD layout, resize, chrome, hotkeys and the stage monitor | `tests/hud-layout.test.ts`, `tests/hud-resize.test.ts`, `tests/hud-window-controls.test.tsx`, `tests/keyboard-shortcuts.test.ts`, `tests/stage-cam-monitor.test.ts` |
