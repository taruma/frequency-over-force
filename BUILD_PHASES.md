# BUILD_PHASES.md — Phased Build Plan & Mandatory Verification Gates

Execute this project phase-by-phase. **Do not start Phase $N+1$ until every automated check and verification gate in Phase $N$ passes.**

---

## Phase 1: Project Scaffold & Static Data Compilation Pipeline

**Goal:** Initialize the Vite + React 19 + TypeScript + Tailwind stack, extract/adapt the pure core modules needed for *Frequency Over Force*, and compile the three source files into one verified, cross-linked static dataset.

### Deliverables
- Clean project scaffold (`package.json`, `tsconfig.json` strict mode, `vitest`, linter).
- Pure `src/core/` domain layer (zero React/DOM imports):
  - ScriptFlow `v0.4.0` Auteur Script parser & clause tokenizer (`Macro-Block`, `Macro-State`, `Sub-State`).
  - StageFlow stateless YAML score parser & frame math (`computeStageFrame(t, score)`), including the `blocking` timeline (`23` segments) and the single `observer_shots` spline — both are required inputs to the frame engine.
  - Pre-compiled *Frequency Over Force* bundle linking Part I + Part II Sub-States, all `108` SceneFlow cues (via `subStateId` + optional local offsets), all `16` StageFlow shots (`0..68.5s`), and 3D entity/camera references.
  - A **build-time** compile step (`scripts/compile-fof.ts` or equivalent) that emits the cross-linked dataset and **fails the build** if any cue fails to bind — see `SPEC.md` §3.2 Step 4.

### Phase 1 Gate Checks (Must Pass)
- [x] **Compiler & Lint:** `tsc -b` (or `typecheck`) passes with `0` errors; linter passes with `0` errors; the build-time dataset compile step succeeds and emits the cross-linked bundle. — `npm run compile` writes `src/generated/fofDataset.json` (108 cues, 123 Sub-States, 23 Macro-States, 6 blocks, 16 shots, 12 entities, 0 cues crossing a Sub-State) and fails the build on an unbound cue; `npm run typecheck` and `oxlint src scripts tests` report 0 errors.
- [x] **100% Cue Binding Integrity Test (Vitest):** Automated test verifies all `108` cues from `scene_frequency.json` resolve to valid `P1.*` / `P2.*` Sub-State IDs, valid `startTime <= endTime` within `[0, 68.5]`, and non-empty matched text. It must also assert the binding is produced by the `SPEC.md` §3.2 algorithm (part split at legacy `PART II` index `6052`, then monotonic cursor), that the `12` ambiguous cues resolve to the correct occurrence, and that every bound text span matches `selectedText` byte-for-byte. Note: cue coverage ends at `57.98s` — no cue may be expected in `57.98s`–`68.5s`. — `tests/cue-binding.test.ts` (16 tests): 108/108 cues bound; part split at legacy index `6052` with `{ P1: 52, P2: 56 }`; every `subStateId` matches `/^P[12]\.S\d+\.\d+$/` and exists in the dataset; `selectedText` reproduced byte-for-byte from both the Part text and the legacy `scriptText`; monotonic order inside each Part; `0` cues crossing a Sub-State; every window inside `[0, 68.5]` with `startTime <= endTime`; coverage `{ startTime: 0, endTime: 57.98 }` with no cue after `57.98`; the cue-type distribution `{ shot: 10, action: 60, audio: 17, dialogue: 19, environment: 2 }`; and the `12` ambiguous cues (`2`–`3` occurrences each) resolving to `12` distinct legacy spans.
- [x] **16-Shot Stage Determinism Test (Vitest):** Automated test verifies `frequency-over-force.yaml` parses cleanly (`duration === 68.5`, `16` shots, `12` entities, `23` blocking segments, `1` observer spline) and `computeStageFrame(t)` produces identical outputs whether scrubbed forward or backward at representative timestamps (`0s`, `12s`, `34s`, `68.5s`). — `tests/stage-determinism.test.ts`: `durationSec === 68.5`, `16` shots tiling `0`–`68.5` with no gap, the `12` expected entity ids, `23` blocking segments and `1` observer spline; identical frames at `[0, 12, 34, 68.5]` scrubbed forward and backward and on repeat evaluation, plus clamping and active-shot checks.
- [x] **Score Semantics Pinned (Vitest):** Freeze the `SPEC.md` §5.3 decisions in tests — blocking gaps hold the previous pose (assert across Mark/Robert gap boundaries), the metronome pose before `10.958s`, the metronome vertical anchor convention, and entity-relative `target`/`focus` resolution (`"mark.chest"`, `["lamp", "robert.chest"]`, `"metronome"`). — `tests/score-semantics.test.ts`: the Mark and Robert gaps hold the last finished pose and label the frame with a `hold:` cue; the metronome sits at its definition pose at `0` and `10.9` (before its first blocking cue at `10.958s`) and holds the placed-on-desk pose afterwards; position is the entity base, so the metronome rests on the desk top and a prop centre sub-anchor sits half a height above `position.y`; and `mark.chest` and `["lamp", "robert.chest"]` resolve to the authored camera targets.
- [x] **Pure Core Boundary Check:** Automated check (not manual inspection) verifying `src/core/` has zero imports from `react`, `react-dom`, or browser globals (`window`/`document`). — `tests/core-purity.test.ts`: it finds the core files, then asserts no `react`, `react-dom` or `three` import and no `window` / `document` global.

---

## Phase 2: Single Master Clock, Option 1 YouTube Viewport & 3D Stage Core

**Goal:** Stand up the single `MediaClockDriver` driving both the persistent DOM YouTube player (`9yeuOPMfxPY`) and the 3D lecture hall diorama at locked 60fps with zero per-frame React re-renders.

### Deliverables
- `MediaClockDriver` (`youtube` + `procedural` fallback for offline/headless testing) with `performance.now()` drift-corrected 60fps extrapolation and synchronous seek anchoring.
- Persistent DOM YouTube viewport (Option 1 — never unmounted across UI/camera mode switches).
- Three.js / React Three Fiber 3D stage rendering *Frequency Over Force* (`stage_riser`, `chalkboard`, `desk`, `papers`, `lamp`, `metronome`, 4 floor spike marks, directional `mark` & `robert` mannequins, `StageCamera` frustum/focus rig, `ObserverCameraRig`).
- Dual-tier `useFrame` loop (`frameRef` imperative updates at 60fps, throttled `~95ms` React HUD snapshot, `frameloop="demand"` when paused).

### Phase 2 Gate Checks (Must Pass)
- [x] **Build & Typecheck:** Clean production build (`vite build`) and strict TypeScript pass.
  - *Result:* `vite build` clean (682 modules); `tsc --noEmit` 0 errors; `oxlint` 0 errors.
- [x] **Clock & Driver Unit Tests (Vitest):** Verify YouTube clock extrapolation math, optimistic seek lock (no rubberbanding), and end-of-timeline clamping at `68.5s`.
  - *Result:* 39 tests in `tests/youtube-clock-math.test.ts` + `tests/media-drivers.test.ts` — extrapolation, all three drift bands, the `0.75 × rate` cap, seek latch (no rubberbanding), same-call-stack seek anchoring, buffering freeze, and clamping at `68.5s`.
- [x] **60fps Zero-Churn Audit:** Inspect `useFrame` callbacks to verify zero React `setState` calls and zero per-frame `new THREE.Vector3()`/`Quaternion()` allocations inside hot render ticks.
  - *Result:* automated `tests/zero-churn.test.ts` scans every `useFrame(` call under `src/stage/**` and `src/hooks/**` (inline and same-file named callbacks) and rejects state setters, `useState(`, `new THREE.*`, `.map/.filter/.flatMap/.reduce/.forEach(`, `Object.keys/values/entries(`, `JSON.*` and spread. 6 callbacks audited, 0 violations.
- [x] **Pause-to-Demand & YouTube Persistence Check:** Verify in browser that:
  1. Switching between **Scripted Observer**, **Free Orbit**, and **Stage Cam POV** does **not** reload/reset the YouTube `<iframe>`.
  2. Pausing unlocks free 3D orbit immediately and stops continuous GPU frame spinning when idle.

  - *Result (in-app browser, dev server):*
    - **Persistence:** after cycling Scripted Observer → Free Orbit → Stage Cam POV → Scripted Observer and Dock → Float → Hide → Dock, the container node and its `<iframe>` node are the **same objects** and `document.querySelectorAll('iframe').length === 1`.
    - **Idle GPU:** WebGL draw calls patched at runtime — `0` draws over 1.2s while paused; `9,558` draws over 1.5s while playing (`frameloop="demand"` confirmed).
    - **Pause-to-orbit:** a drag on the canvas while paused rotates the observer camera.
    - **Clock pipeline:** verified end-to-end on the procedural driver (`?clock=procedural`) — Play advances the timecode and the stage at 60fps, Pause returns to `0` draws.
    - **Not verified:** actual YouTube *playback*. The embed mounts, reports ready, and persists, but the video does not start in the in-app browser even with a direct click inside the iframe. Re-check in a normal desktop browser.

---

## Phase 3: Synchronized Auteur Script Reader & Multi-Track Cue Timeline

**Goal:** Integrate the ScriptFlow-style `v0.4.0` Auteur Script presentation and SceneFlow-style cue synchronization + multi-track timeline onto the exact same master clock.

### Deliverables
- Collapsible Staging Macro-Blocks (`[INTENT]`, `[LOGIC]`, `[AESTHETIC]`, `[OPENING]`, `[CONTINUITY PROTOCOL]`) and continuous `[EXECUTION]` Macro-State / Sub-State list (`P1.S1..P2.S12`).
- Real-time active cue resolution (`findActiveCues(t)`) illuminating active Sub-States/clauses and auto-scrolling smoothly without fighting manual user scroll.
- Multi-track horizontal timeline displaying *Frequency Over Force*'s 5 active cue categories (`shot`, `action`, `audio`, `dialogue`, `environment`) alongside StageFlow's 16 shot boundary bands (`shot-01`..`shot-16`), with a 60fps playhead synced to the shared clock.

### Phase 3 Gate Checks (Must Pass)
- [x] **Cue Lookup & Alignment Tests (Vitest):** Verify `findActiveCues` at edge timestamps (`0.0s`, shot cuts, overlapping cues, `68.5s`) and verify all category filters work deterministically. Include the **cue-free tail**: `findActiveCues(t)` returns an empty set for every `t` in `(57.98, 68.5]`, and the UI has a designed empty state for it (`SPEC.md` §5.2).
  - *Result:* `tests/active-cues.test.ts` (11 tests) covers `t=0`, inclusive window edges, overlapping cues at `27.28s`, determinism at all 16 shot cuts, every category filter, the offset-vs-raw window decision, Sub-State illumination, and an empty set across the whole tail. The HUD shows an explicit "no active cues — fade & title card" state.
- [x] **Single-Clock Sync Verification:** Confirm zero duplicate clocks/intervals driving the timeline; playhead, 3D stage, and active script Sub-States stay synchronized during normal playback, `0.5x`/`1.5x` rate changes, and rapid scrubbing.
  - *Result:* `tests/single-clock.test.ts` asserts the playhead hook uses `requestAnimationFrame` + `driver.getCurrentTime()` with no `setInterval`/`setTimeout`, that the timeline creates no timers and never derives time (`Date.now`/`new Date`), and that active cues resolve from the shared snapshot timestamp. Measured in-browser against the page clock: `1x` = 0.99 film-s/s, `0.5x` = 0.51, `1.5x` = 1.51; rapid scrubbing to 20%/55%/80%/35% landed at 13.85s / 37.86s / 54.92s / 24.12s with the needle tracking each seek.
- [x] **Auto-Scroll Yield Check:** Manually scrolling the script pane during playback/pause does not snap back aggressively or lock out user inspection.
  - *Result:* the yield policy is pure and unit-tested (`src/ui/autoScrollPolicy.ts`, `tests/auto-scroll-policy.test.ts`). In-browser with real keyboard input: two `PageDown` presses moved the pane `48 → 509px` and surfaced the "Jump to active" affordance; the pane held at `509px` for 1.5s and stayed put through 1.2s of playback (no snap-back); after the 2.5s yield window auto-follow resumed (`509 → 310px`, affordance cleared).

---

## Phase 4: Interactive Pause Playground & Bidirectional Cross-Linking

**Goal:** Turn the paused state into an exploratory 3D/cue/script playground where every layer talks to the others.

### Deliverables
- **Pause Active-Cue Inspector:** Clear inspection of all concurrent cues active at paused timestamp `t`, plus 1-click **Play/Loop Cue** (`[startTime, endTime]`) and `[` / `]` frame-stepping (`±1/30s`) with instant 3D + cue updates.
- **Cue / Sub-State $\to$ 3D Interaction:** Clicking a cue or Sub-State seeks (or loops) its window and optionally focuses/frames the linked 3D entity or camera setup (`mark`, `robert`, `metronome`, `CAM 01..04`).
- **3D Entity / Camera $\to$ Script & Cue Interaction:** Clicking a 3D mannequin, prop (`metronome`, `desk`), or camera frustum in the paused 3D stage highlights its active cues and current script Sub-States at `t` and shows its blocking/optical telemetry.
- **Stage Cam POV & Video Comparison:** Seamless toggle/comparison between the YouTube reference footage and the live 3D Stage Camera POV.

### Phase 4 Gate Checks (Must Pass)
- [x] **Cross-Link Mapping Tests (Vitest):** Verify entity-to-cue and cue-to-3D-focus lookup helpers return accurate targets across both Part I and Part II.
  - *Result:* `tests/crosslink.test.ts` (14 tests) covers entity→cue/Sub-State/shot resolution for `mark`, `robert`, `metronome` and `desk`, confirms the lead characters span **both** Part I and Part II, validates every entity→cue→Sub-State link, narrows to cues/Sub-States active at a timestamp, resolves cue→Sub-States/entities/shots/camera slot, derives bounded loop windows for all 108 cues, and checks blocking/optical telemetry.
- [x] **Interactive Round-Trip Verification (Browser):**
  1. Pause mid-dialogue $\to$ orbit freely around Mark, Robert, and the metronome $\to$ click `metronome` or `mark` $\to$ verify matching cues and script Sub-States highlight.
  2. Click a cue in the timeline/script $\to$ verify playhead seeks accurately, 3D stage snaps immediately while paused (`0ms`), and cue-looping stays bounded cleanly.
  3. Step frames with `[` / `]` while paused $\to$ verify 3D stage, active cues, and timecode update in sync.

  - *Result (in-app browser, procedural clock, paused at `11.99s` in `shot-04`):*
    - **Entity → cue/script:** clicking `mark` in the 3D stage selected it, showed its telemetry (position `-2.08, 0.30, -0.05`, yaw `92°`, blocking cue `hold:mark-04-reset-offscreen`, `shot-04`, 35mm, deep DoF, focus `7.11m`), listed **its 2 active cues**, outlined **40** of its Sub-States in the script and ringed **40** of its cue bars on the timeline; the amber selection ring followed the entity.
    - **Cue → 3D:** a timeline click seeked and the stage snapped in the **same read** (`00:00.00 → 00:11.99`, `shot-01 → shot-04`, 5 → 2 active cues, needle `0% → 17.5%`) with no wait — `0ms` while paused.
    - **Looping:** looping `cue-022` (`10.84s–13.50s`) held playback inside the window and wrapped cleanly (`11.40, 12.11, 12.72, 13.36, 11.37, 12.09, 12.63, 13.23`).
    - **Frame step:** three `]` steps advanced `11.99 → 12.02 → 12.05 → 12.09` with the needle moving in lockstep.
    - **Focus:** "Focus in 3D" switched Stage POV → Free Orbit and framed the selected entity.
    - **Compare:** the toggle switches to Stage POV with the film docked. (This run used `?clock=procedural`, which mounts no iframe; iframe persistence across layout changes was verified in Phase 2 in YouTube mode.)

---

## Phase 5: Performance Hardening, Polish & Final Verification

**Goal:** Audit runtime performance, eliminate edge-case bugs, verify responsive layout resilience, and finalize documentation.

### Deliverables
- Final performance audit (React Profiler / Chrome Performance trace during playback & idle pause).
- Keyboard shortcuts (`Space`, `[` / `]`, `ArrowLeft`/`ArrowRight`, camera mode toggles, layout focus toggles) guarded against input elements.
- Clean `README.md` documenting how *Frequency Over Force* runs, its architecture, and how it honors the three sibling reference repos.

### Phase 5 Gate Checks (Must Pass)
- [x] **Full Automated Suite:** `tsc -b` (0 errors), linter (0 errors), `vitest run` (all unit/integration tests pass), `vite build` succeeds cleanly.
  - *Result:* `tsc -b` 0 errors and `tsc --noEmit` 0 errors; `oxlint src scripts tests` 0 errors; `vitest run` all green (14 files); `npm run build` (compile + typecheck + vite build) clean.
- [x] **Read-Only Sibling Check:** Confirm `git status` in `stageplay`, `Screenplay-Sync`, and `ScriptFlow` shows **zero modifications**.
  - *Result:* `git status --porcelain` reports `0` modified files in all three repositories.
- [x] **Runtime Performance Budget Check:**
  - During continuous playback: smooth 60fps 3D + timeline motion without React re-render spikes.
  - While paused and idle: `0` continuous WebGL render frames firing (`frameloop="demand"` verified).
  - Full `0.0s` $\to$ `68.5s` walkthrough tested end-to-end across YouTube playback, pause-orbit, entity clicking, cue looping, and Stage POV switching.

  - *Result (in-app browser, procedural clock):*
    - **Playback:** WebGL draw calls `3,747/s`; the React HUD path updated at **9.5 Hz** (timecode mutations), i.e. the ~10Hz tier — no per-frame React churn. The browser's own rAF cadence measured `45.8/s`, which is this environment's ceiling rather than an app limit.
    - **Paused and idle:** `0` draw calls, `0` DOM mutations and `0` timecode updates over 1.5s, before play and after pause.
    - **Walkthrough `0.0s → 68.5s`** at `1.5×`: `7.76 → 15.52 → 23.24 → 31.01 → 38.77 → 46.57 → 54.24 → 62.04 → 68.49`, active cues `4,4,4,9,5,3,3,0,0`; the cue-free tail showed the designed empty state from `62.04s` and playback paused at the `68.5s` ceiling.
    - **Interactions:** pause-orbit, entity clicking, cue looping (bounded, wrapping) and Stage POV switching were each verified (Phases 2–4); keyboard shortcuts (`Space`, `[`/`]`, arrows, `1`/`2`/`3`, `V`, `H`) verified with real key presses.
    - **Not verified:** YouTube *playback* itself — the embed mounts, reports ready and persists, but does not start in the in-app browser.

---

## Phase 6: Textured Stage Look (Procedural Lecture-Hall Set)

**Goal:** Add a switchable, procedurally textured 3D look of the *Frequency Over Force* lecture hall beside the blueprint diorama, without touching blocking, camera math, the single master clock, or the entity interaction contract.

### Deliverables
- `src/stage/textured/`:
  - `stageLook.ts` / `seededRandom.ts` — pure look selection and seeded, tileable noise (unit-tested).
  - `proceduralTextures.ts` — canvas-painted walnut, wall panels with a baked normal map, parquet, stage deck, plaster, ceiling, three chalkboards, paper, clock face, leaded glass, light pane, contact shadow and the figures' cloth weave, cached for the session.
  - `boxBatch.ts` — merged world-UV boxes plus inward-facing planes, with per-face fit UVs and a grain axis so wood runs along each member.
  - `partBuilder.ts` — merges boxes, lathes and extrusions into one mesh per material.
  - `texturedMaterials.ts` / `texturedPropParts.ts` — film-matched materials and prop geometry (`stage_riser`, `chalkboard`, `desk`, `papers`, `lamp`, `metronome`).
  - `TexturedEntity.tsx` — textured prop renderer mirroring `DirectionalMannequin`'s imperative 60fps contract.
  - `figureMaterials.ts` / `figureParts.ts` / `TexturedFigure.tsx` — film-matched costumes and clothed figure geometry for `mark` and `robert`, and the figure renderer (same imperative contract, facing arrow kept).
  - `TexturedStageSet.tsx` / `TexturedEnvironment.tsx` — static architecture and offline IBL from three's bundled `RoomEnvironment`.
- Header toggles `Stage: Blueprint / Textured` and `Figures: Blueprint / Textured` in `src/app/ObservatoryApp.tsx`, persisted independently by `src/ui/stageLookStorage.ts`.
- `_dropbox/` (23.9 MB reference footage + 15 first frames) added to `.gitignore`; no image assets are shipped.

### Design Notes
- **Dollhouse shell:** walls, ceiling and floor are inward-facing planes, so the observer camera (~11m up, outside the walls) looks into the room from any side while Stage Cam POV still sees a closed hall. The suspended light is a solid tray drawn only for cameras beneath it.
- **Characters have their own look:** `mark` and `robert` switch between the blueprint mannequin and a textured figure independently of the stage look; the four spike marks always stay blueprint.
- **Stage POV sight line:** the score's stage camera sits low at the back of the house, so the benches are backless and there is no audience rail; the deck and its oak nosing are carried to the side walls by set-dressing wings.
- **Budget:** static geometry is merged per material (14 set meshes plus 3 for the light, at most 8 per prop, at most 9 per figure); no shadow maps; textures are painted once from fixed seeds.

### Phase 6 Gate Checks (Must Pass)
- [x] **Build & Static Checks:** `tsc --noEmit` 0 errors, `oxlint src scripts tests` 0 errors, `vitest run` all green, `npm run build` clean.
  - *Result:* `19` test files / `161` tests pass; build clean (`721` modules).
- [x] **Look & Texture Determinism Tests (Vitest):** `tests/stage-look.test.ts` pins both looks (stage and figures): their defaults, unknown-value fallback, toggling, that the textured prop list matches every `prop` entity in the score (characters and marks excluded) and the figure list every `character`, seeded-random determinism and exact noise tiling.
- [x] **60fps Zero-Churn Audit:** the existing `tests/zero-churn.test.ts` now also audits `src/stage/textured/**`; `0` violations.
- [x] **Interaction Contract Preserved (Browser):** clicking the textured desk selects it and opens its telemetry; the stage and figure looks toggle both ways and independently, and each is remembered across reloads; clicking a textured figure selects it and opens its telemetry; the floor marks stay blueprint.
- [x] **Pause-to-Demand Preserved (Browser, procedural clock):** `0` WebGL draw calls over 1.2s while paused and idle with either figure look; over 2s of playback from the top, the scripted view draws `81.2` calls per frame (blueprint stage, mannequins), `85.2` (blueprint stage, textured figures), `93.2` (textured stage, mannequins) and `97.2` (textured stage, textured figures).
- [x] **No Network Assets:** image-based lighting comes from three's bundled `RoomEnvironment`; every surface is painted at runtime.
  - *Not verified:* YouTube playback (unchanged from Phases 2 and 5).

---

## Phase 7: Motion Language & Design System (UI-Only Motion, Token Layer, Visual Refresh)

**Goal:** Give the HUD one motion language and one design-token source — motion tokens, type/spacing/radius/elevation scales, a 2D↔3D palette bridge and a refreshed light theme — with a reduced-motion policy that follows the OS and can be overridden in the app. Motion is **UI-only**: the 3D stage, the master clock and the instant cut/seek contracts are not touched.

**Scope agreed before any code:**
- **Motion surfaces:** DOM HUD only — windows, popovers, tooltip, controls, and cue/shot/Sub-State state changes. No eased camera moves, no stage or playhead animation.
- **Design system:** motion tokens **+** type/spacing/radius/elevation scales **+** 3D palette bridge **+** visual refresh.
- **Reduced motion:** follow `prefers-reduced-motion`, plus an in-app control persisted in `localStorage`.
- **Dependencies:** none added — CSS transitions plus a small keyframe allowlist.

**Unchanged invariants (every sub-phase):**
- `MediaClockDriver` stays the only time source; no animation may add a timer that feeds cues, script or stage.
- `computeStageFrame(t, score)` stays stateless; nothing under `src/core` changes.
- Camera mode switches stay `0ms` cuts; scrub, seek and frame-step stay instant.
- `frameloop="demand"` while paused; idle paused GPU work stays `0`.
- The `tests/zero-churn.test.ts` hot-path rules are unchanged.
- The YouTube host is never unmounted; hiding a window only changes painting and input.
- Window drag and resize stay imperative and un-animated — a `transform` transition on a window would rubber-band the drag (`src/ui/HudPanel.tsx:119`).

### 7A — Token layer, scales and motion language (no visual change)

**Deliverables**
- `src/design/` — a new pure layer with the same rules as `src/core` (no React, three, DOM or browser globals):
  - `palette.ts` — semantic colours: surfaces, borders, text ramp, accent/selection/playhead, focus ring, phase badges, v0.4.0 syntax tokens, cue categories.
  - `scales.ts` — type steps, control heights, spacing, radius, elevation.
  - `motion.ts` — durations, easings, the animatable-property allowlist, the keyframe allowlist and the pure reduced-motion resolver.
  - `tokens.generated.css` — emitted by `scripts/emit-design-tokens.ts`, wired into `npm run compile` (and therefore `npm run build`) and imported by `src/index.css`.
- `src/ui/tokens.ts` keeps its role as the class-name layer and composes the scales; literal values live only in `src/design/`.
- **Motion tokens:** durations `0 / 120 / 200 / 300 ms` (instant / fast / base / slow); easings `out` = `cubic-bezier(0.16, 1, 0.3, 1)` (already used by the waterfall rail), plus `in` and `in-out`. Today's values map one-to-one: rail `150ms` → `fast`, HUD container `200ms` → `base`, window fade `300ms` → `slow`.
- **Property policy:** animate `opacity`, `transform` and colour (`color`, `background-color`, `border-color`, `box-shadow`) only. No layout properties, no `filter` / `backdrop-filter`, and no `transition-all` (two `iconPill` tokens use it today).
- **Micro-interactions** — enter and exit where the node stays mounted, enter-only where it unmounts:
  - Window show/hide and per-window / master opacity — fade at `slow`; `pointer-events` flips immediately.
  - Popovers (header Settings, window menu) — **enter only**; closing stays instant. An exit fade would keep the dialog mounted while closed, which collides with the `usePopover` focus contract and with `tests/app-header.test.tsx:127-130` (a closed menu must render none of its content and exactly three buttons).
  - Diorama hover tooltip — **enter only**; it is shown by removing `hidden`, and transitions do not run from `display: none`, so entering nodes use a keyframe.
  - Buttons, pills, segmented control, switch thumb — hover and press at `fast`.
  - Cue bars, shot bands, Sub-State highlight, source match — colour cross-fade at `fast`; `data-active` / `data-highlighted` and the active class flip in the same commit, never delayed.
  - "Jump to active", player-error chip, film error overlay — fade at `base`.
  - Full script ↔ Compact — body cross-fade only; the window rectangle stays instant because it is committed layout.
  - Never animated: timecode text, shot readout text, playhead needle, script auto-scroll (already `behavior: 'smooth'`; `'auto'` under reduced motion).
- **Reduced motion:** `resolveMotionPreference(osPrefersReduced, stored)` over `'system' | 'full' | 'reduced'` (default `system`); `fof-motion-pref-v1` in guarded `localStorage` (same shape as `src/ui/stageLookStorage.ts`); a `useMotionPreference` hook that subscribes to the media query's `change` event; a `data-motion="full|reduced"` attribute on the app root; CSS that collapses every motion token to `0ms` and disables transform entrances under `reduced`. The control is a three-way **Motion** row (`System` / `Full` / `Reduced`) in the Settings popover, so the OS-following state stays reachable.

**Design Notes**
- Keyframe allowlist: `obs-fade-in`, `obs-popover-in`, `obs-tooltip-in`. Nothing else animates on mount.
- `src/ui/ScriptReader.tsx:31` holds the app's only `backdrop-blur-sm`; it stays out of the motion path (nothing animated may sit on or under it), and 7C decides whether it survives.
- Timeline colour transitions run on the main thread: keep them at `fast` and only on state change, never per playhead frame.

### Phase 7A Gate Checks (Must Pass)
- [x] **Build & Static Checks:** `tsc --noEmit` 0 errors, `oxlint src scripts tests` 0 errors, `vitest run` all green, `npm run build` clean. — 35 files / 269 tests; 41.08 kB minified CSS.
- [x] **Design-Layer Purity Test (Vitest, new):** `src/design/**` imports no React or three and touches no browser globals, mirroring `tests/core-purity.test.ts`. — `tests/design-purity.test.ts`.
- [x] **Token Freshness Test (Vitest, new):** regenerating `tokens.generated.css` from `src/design/**` yields a byte-identical file, mirroring `tests/dataset-freshness.test.ts`; drift fails the build. — `tests/design-tokens.test.ts`.
- [x] **Scale-Adoption Audit (Vitest, new):** no literal design value outside `src/design/**` — no arbitrary `text-[Npx]`, `h/w-[Npx]`, `rounded-[…]`, `shadow-[…]`, `tracking-[…]`, no `duration-*` utility, no undeclared `ease-*` name, no `transition-all`, no raw `cubic-bezier(` and no stylesheet `transition:` shorthand — and every named step a component uses (`text-*`, `h/w-*`, `rounded-*`, `shadow-*`, `tracking-*`, `motion-*`, `ease-*`) must be a declared scale step. Pre-7A inventory the audit now forbids: `56` arbitrary font sizes, `45` radius utilities, `18` shadows, `18` arbitrary sizes, `28` transition utilities, `2` durations. — `tests/scale-adoption.test.ts`.
- [x] **Motion-Policy Audit (Vitest, new):** no transition or animation on layout properties or on `filter` / `backdrop-filter`, and none through an inline `style`; `src/stage/**` declares no CSS motion of its own (the diorama tooltip's enter keyframe comes from the shared `UI_TOKENS.layout.stageTooltip` token); a HUD window never transitions `transform`; only the three allowlisted keyframes exist and popovers stay enter-only. — `tests/motion-policy.test.ts`.
- [x] **Reduced-Motion Tests (Vitest, new):** resolver truth table (`system` / `full` / `reduced` × OS reduced on and off), storage round-trip, corrupt-storage and no-browser fallbacks, and the effective root attribute. — `tests/reduced-motion.test.tsx`.
- [x] **Existing Contracts Re-Run:** `tests/zero-churn.test.ts` 0 violations; `tests/single-clock.test.ts` and `tests/hud-window-controls.test.tsx` (inline `opacity:0.6` / `opacity:0`) unchanged in intent. — all three files are unmodified; the only pre-existing test file 7A changed is `tests/app-header.test.tsx` (the two new Settings props in its fixture), alongside five new test files and `tests/helpers/sourceText.ts`.
- [x] **Runtime Behaviour Preserved (Browser, `?clock=procedural` plus the default clock for the iframe check):**
  1. Paused and idle once transitions settle: `0` WebGL draws and `0` DOM mutations over 1.5s — no animation may leave a timer or rAF running. — passed: `0` draws and `0` mutations over 1504 ms at 1280×720.
  2. Playing: the HUD React path stays at ~10Hz with no new per-frame renders, and a 10s trace at `1x` shows no long task over 50ms. — passed: 98 timecode updates in 10 s (median gap 107 ms, max 121 ms) and 0 long tasks; the only 60fps DOM writes are the imperative playhead styles (227 per 3.2 s), React text sits at ~10Hz and state flips only on boundaries.
  3. Window show/hide with the fade on: the film host node and its `<iframe>` are the same objects and `document.querySelectorAll('iframe').length === 1`. — passed in both clocks: the procedural clock keeps the host node, its child count and the iframe count; the default clock mounts the YouTube iframe and it stays the same object with `1` iframe across hide and show. Each fade ran 16–17 intermediate opacity frames and `pointer-events` flipped at the commit.
  4. Popovers: Escape, outside press, tab-out and focus return behave as before; global shortcuts are unaffected. — passed except tab-out, which this browser tab cannot exercise: its document has no OS focus (`document.hasFocus() === false`), so Chromium dispatches no `focusout` at all. `src/ui/usePopover.ts` and `src/ui/HudWindowMenu.tsx` are untouched by 7A (empty `git diff`), so tab-out is unchanged by construction. Verified in the browser: keyboard open, `obs-popover-in` on enter, Escape closing instantly with focus back on the trigger, outside press, `2` switching the camera while the menu stays open, and Space on the trigger closing the menu without reaching play.
  5. Drag and resize still track the pointer with no transition lag. — passed: a title-bar drag of (+40, +25) moved the film window by exactly that; a corner drag of (+40, +30) gave 360×235 (16:9 plus the 32px title bar); the commit survived a re-render; the window computes `transition-property: opacity` and `transition-delay: 0s`, so nothing lags the pointer.
  6. Reduced motion: with the OS setting emulated, and with the control set to `Reduced`, every animated element computes `transition-duration: 0s` / `animation-duration: 0s`, no transform entrance runs, and the choice survives a reload. — passed: `Reduced` gives `data-motion="reduced"`, 0 of 691 elements with a non-zero duration or an animation (205 of 634 under full motion), `animation-name: none` and `transform: none` on the popover, and the choice survives a reload; with the preference on `System`, a patched `matchMedia` plus a re-render flips the root to `reduced` and back.
  - *Not verified:* YouTube playback (unchanged from Phases 2, 5 and 6) and the media-query `change` subscription (this tab cannot emulate the OS setting; the System path was exercised through a re-render instead).

**7A Implementation Notes**
- The scale audit allows a component to use a declared step directly (`rounded-lg`, `shadow-md`, `text-mini`); only literal values and undeclared names fail it.
- Tailwind's scan is scoped in `src/index.css` (`source(none)` plus `@source "../src"`, `@source "../index.html"`, `@source not "../src/core"`, `@source not "../src/generated"`): auto-detection also read the audit fixtures, the build docs and the score data, and emitted utilities the app never uses. This is a build-config change beyond the token layer.
- One unused bare `.transition` utility still reaches the bundle, because the word `transition` appears in comments and identifiers under `src/stage` and `src/design`; no element uses it.
- Three `border-radius` declarations remain in `src/index.css` (the two 2px source-match rules and the scrollbar thumb's `9999px`); they are raw declarations rather than utilities, the audit does not cover them, and 7C owns them.

### 7B — 2D ↔ 3D Palette Bridge

**Deliverables**
- `src/design/palette.ts` is the single source for the light theme. `src/index.css` keeps its semantic custom-property names and the Tailwind `@theme` bridge, but the values are emitted from the TS source.
- `src/stage/dioramaTheme.ts` imports the same palette for `bg`, `fog`, `dot`, grid, border and axis lines, ring and `selectionRing`; `HOVER_RING_COLOR` in `src/stage/DioramaCanvas.tsx` derives from it too. `getDioramaThemeColors()` keeps its signature, so no call site changes.
- No runtime DOM read: the stage never calls `getComputedStyle`, so the first frame is already themed and headless tests stay valid.
- The unused `warm` and `dark` branches stay as explicit literals outside the bridge, documented as unused.

### Phase 7B Gate Checks (Must Pass)
- [x] **Parity Test (Vitest, new):** every light-theme value in `getDioramaThemeColors()` equals its `src/design/palette.ts` entry, and the emitted CSS equals the TS source. — `tests/palette-bridge.test.ts` (8 tests): the light branch resolves `bg`, `dot`, `gridCell`, `gridSection`, `borderLine`, `axisLine`, `ringColor`, `floorColor`, `selectionRing` and both opacities from `DIORAMA_COLORS` / `DIORAMA_OPACITIES`; `fog` stays on `bg`; no tone is taken that the palette does not declare; the four shared tones are references rather than copies; `HOVER_RING_COLOR` names only `SEMANTIC_COLORS` entries; `buildDesignTokensCss()` is byte-identical to `src/design/tokens.generated.css`; and the emitted `:root, [data-theme-category="light"]` and `@theme` blocks equal `SEMANTIC_COLORS` and `{ aliases as var(), THEME_COLORS }` exactly.
- [x] **No-DOM Theming Test (Vitest, new):** `src/stage/**` and `src/design/**` contain no `getComputedStyle`, `document` or `window` reference for theming. — `tests/theming-no-dom.test.ts` (5 tests): `getComputedStyle` is absent from every file under `src/design` and `src/stage`; `document` and `window` are absent from `src/design/**` and from the two stage theming modules (`dioramaTheme.ts`, `dioramaBackdrop.ts`); those modules import neither React nor three; and `getDioramaThemeColors()` still returns its twelve fields with no browser global in scope. The DOM-global pattern is `/(?<![\w-])(?:document|window)(?![\w-])/` so the `window-popover` container name is not a false positive.
- [x] **Stage Tests Green:** `tests/stage-determinism.test.ts`, `tests/stage-look.test.ts` and `tests/diorama-backdrop.test.ts`. — all three pass unmodified; `diorama-backdrop.test.ts:39` still pins `fog` to `bg`. Whole suite at tick time: 37 files / 283 tests, with `npm run compile`, `tsc --noEmit`, `oxlint src scripts tests` and `npm run build` clean (41.34 kB CSS, 1,535.44 kB JS).
- [x] **Looks Intact (Browser):** both stage looks render against the shared backdrop and fog; hover marker and selection ring still read on light and dark surfaces; paused idle stays at `0` draws. — passed at 1280x720 on `?clock=procedural`: the backdrop computes `rgb(233, 231, 229)` with `radial-gradient(circle, rgba(28, 25, 23, 0.13) 1.25px, rgba(0, 0, 0, 0) 1.75px)` at `20px 20px` in both looks; the hover marker and the selection ring were captured separately in Blueprint and in Textured and both read on the surface they stand on; paused idle measured `0` WebGL draws and `0` DOM mutations over 1.5 s in the textured look; canvas 1280x672. Legibility on light tones is established by measurement rather than by a capture, because every entity ground ring stands on a dark surface in the default arrangement — see the notes below.

**7B Implementation Notes**
- The bridge is emitted, not hand-written: `src/design/css.ts` writes the semantic `:root, [data-theme-category="light"]` block and the Tailwind colour `@theme` block (28 aliases as `var(--...)` plus the two blueprint literals) from `src/design/palette.ts`, so `src/index.css` now declares no colour value of its own — only `--script-font-size` and the four font families.
- Diorama tones that already exist in the semantic set are referenced rather than copied (`borderLine` and `ringColor` from `--text-muted`, `axisLine` from `--text-faint`, `floorColor` from `--surface`, `selectionRing` from `--source-match-active-border`); only the backdrop/fog, dot and grid tones are literal palette entries, so a 7C refresh cannot move the 2D surfaces and leave the stage behind.
- `HOVER_RING_COLOR` derives from the palette: Blueprint `{ core: --text-main, halo: --surface }`, Textured `{ core: --surface, halo: --text-main }`. The unused `warm` and `dark` branches keep their reference literals and the module doc comment says this project never selects them.
- Built-CSS comparison: the minifier rewrites `rgba()` to 8-bit hex alpha, so `--source-match-border` (`rgba(217, 119, 6, 0.45)`) ships as `#d9770673` and `--source-match-active-bg` (`rgba(245, 158, 11, 0.46)`) as `#f59e0b75`. That is 8-bit alpha quantization of at most 1/255, not drift: the emitted source CSS is byte-identical to the TS palette and the other 79 of the 81 semantic properties match the bundle exactly. Compare parsed RGBA tuples, not strings, when checking the bundle.
- The 2D side resolves from the same palette at runtime: app background `rgb(245, 245, 244)`, HUD header `rgb(255, 255, 255)`, film window border `rgb(231, 229, 228)`, playhead `rgb(217, 119, 6)` and muted text `rgb(120, 113, 108)`.
- Marker legibility, measured from the palette values (WCAG relative luminance): the hover marker keeps a strong edge on both surface families — its dark core is 17.49:1 on the white floor pool and 14.18:1 on the backdrop, its white halo is 18.10:1 on the textured black `#161616` and 12.43:1 on the textured navy `#22335a`, and across the 46 stage colour literals scanned the stronger of the two edges never falls below 4.35:1. The selection ring has no halo: `--source-match-active-border` measures 3.90:1 on that navy, 5.68:1 on that black, 3.19:1 on the white floor pool and 2.58:1 on the backdrop — under the 3:1 non-text bar that the 7C Contrast Test will enforce, so 7C must retune the token or give the selection ring a halo.

### 7C — Visual Refresh

**Deliverables**
- A values table (before → after) for palette, type scale, control heights, radius and elevation, produced and approved **before** implementation.
- Refreshed light theme under the existing semantic names: neutral ramp, surfaces and borders, text ramp, accent / selection / playhead, focus ring, phase badges, v0.4.0 syntax tokens, and cue-category colours tuned to equal visual weight.
- One elevation system replacing the scattered `shadow-2xs/xs/md/lg/inner` and the custom `.obs-hud-panel` shadow; HUD glass keeps its translucency and gains no backdrop blur.
- Type scale applied across the HUD; the four families in `index.html` stay (Inter, IBM Plex Sans, Libre Baskerville, JetBrains Mono).
- Diorama backdrop, fog, grid and ring colours refreshed through the 7B bridge; the textured look keeps its geometry, materials and lights.
- `README.md` (theme, Settings → Motion, known limitations) and the `SPEC.md` visual-encoding note updated.

**Design Notes**
- `SPEC.md:89` is the constraint: cue categories and script tokens must stay theme-coherent and must not make the 3D viewport or the script visually noisy. The refresh re-tunes values; it adds no decoration.
- Everything the refresh touches in the 3D layer is colour only — no geometry, material, light or camera change.

### Phase 7C Gate Checks (Must Pass)
- [x] **Contrast Test (Vitest, new, pure):** every declared text-on-surface pair ≥ 4.5:1, and non-text UI that identifies a control, a state or a badge ≥ 3:1 — control borders, badge and token outlines, the danger border, source-match borders, the playhead, the focus ring, cue bars and the 3D markers — including phase badges, syntax tokens and cue badges. Structural hairlines (`--border-main`, `--border-subtle`, `--tok-rail`) are exempt by design: they divide surfaces and identify nothing. — `tests/contrast.test.ts` holds the declared pair table, the hover-ring dual-edge check, coverage guards that fail when a token gains a consumer without a declared pair, and the 14 badge families; whole suite 38 files / 288 tests.
- [x] **Before / After Captures:** the default arrangement (film, script, inspector, timeline) and both stage looks, reviewed against the approved values table. — eight captures at 1280×720 on `?clock=procedural` (Details and Film & Diorama × Textured and Blueprint), before and after. The after set reads back app background `rgb(245,245,244)`, control border `rgb(145,136,132)`, playhead `rgb(178,98,5)`, resting cue bar `rgb(174,101,255)`, active cue bar `rgb(126,34,206)`, cue badge border `rgb(174,101,255)` and the inactive source-match underline `rgb(200,109,6)`.
- [x] **All 7A and 7B Gates Re-Run Green.** — static: `npm run compile`, `tsc --noEmit`, `oxlint src scripts tests` and `npm run build` clean (40.52 kB CSS, 1,535.56 kB JS); `vitest run` 38 files / 288 tests. Browser, on the new build at 1280×720: 7B backdrop `rgb(233,231,229)` plus the dot grid in both looks, hover probe `cursor: pointer` in both looks, paused idle `0` draws / `0` mutations over 1.5 s. 7A — (1) paused idle `0` draws / `0` mutations; (2) playing 10.29 s with the HUD kept awake: 100 timecode updates (9.72/s, median gap 106 ms, max 113 ms), `0` long tasks, and the only style writes were the imperative playhead (769, 74.7/s); (3) window show/hide in both clocks: 19 intermediate opacity frames each way, `pointer-events` flipping at the commit, the film host and the YouTube `<iframe>` the same objects and `document.querySelectorAll('iframe').length === 1`; (4) popovers: keyboard open with `obs-popover-in`, Escape closing with focus back on the trigger, outside press, `2` switching the camera while the menu stays open, Space on the trigger closing the menu without reaching play; (5) drag (+40,+25) and resize (+40,+30 → 360×235) with `transition-property: opacity` and `transition-delay: 0s`, the commit surviving a re-render and `Reset HUD` restoring the default 320×212; (6) reduced motion: `Reduced` gives `data-motion="reduced"` with 0 of 524 elements animating (183 of 524 under full motion), popover `animation-name: none` and `transform: none`, the choice survives a reload, and on `System` a patched `matchMedia` flips the root to `reduced` and back.
- [x] **Read-Only Sibling Check:** `git status --porcelain` reports zero modifications in `stageplay`, `Screenplay-Sync` and `ScriptFlow`. — all three empty.

**7C Implementation Notes**
- The border policy is Variant A as approved: only borders that identify a control, a state or a badge are held to 3:1. The gate wording above was amended to say so, and the three structural hairlines are documented as exempt in `README.md` and `SPEC.md`.
- Border tones landed one step darker than the approved table, so they also clear 3:1 on the timeline lane surfaces — a resting cue bar now reuses the category outline tone.
- Retuned values: `--text-muted` `#6a6460`, `--text-faint` `#776f6a`, `--border-control` `#918884` (new), `--danger-border` `#fb473c`, `--source-match-border` `#c86d06` (opaque) and `--source-match-active-border` `#b26205`; the focus ring now consumes `--focus-ring` (`#78716c`) instead of `--text-faint`. `--text-placeholder`, `--color-support` and `--color-support-hover` and their aliases were removed; `--color-border-control` was added. The 7 phase and 7 token outline colours were retuned with them.
- The type ladder collapses the four half-pixel steps by rounding up (`tiny`→`mini`, `small`→`normal`, `medium`→`xs`, `regular`→`heading`); `text-xs` is safe because Tailwind's `text-xs` reads `--tw-leading` first, so a `leading-*` utility still wins.
- Radii keep `sm`…`2xl` and gain `xs` (2px) and `full` (9999px); elevation is three steps (`raised`, `overlay`, `pressed`). The three raw `border-radius` declarations and the `.obs-hud-panel` shadow in `src/index.css` now come from the scale.
- Control heights are unchanged (22px mini, 30px pill) — deliberate.
- Resting cue bars moved from a 30% tint (≈1.3:1) to the category outline tone (≥3.15:1 on the lane); active bars keep the text tone.
- `--text-faint` is declared against the four resting surfaces only (it is never painted on a hover fill), and the 3D marker pairs are declared against the backdrop and the floor pool only, since grid lines are hairlines and the stage platform / textured deck are darker than any palette tone.
- `.auteur-source-match` is declared in `src/index.css` but no element carries it: this app paints an inactive match as a dotted underline in `--source-match-border`. The measured runtime colour `rgb(200,109,6)` comes from that underline and from the active shot band's 1px inset ring.
- Compare parsed RGBA tuples, not strings, when checking the bundle: the minifier rewrites `rgba(245,158,11,0.22)` to `#f59e0b38`.

---

## Phase 8: HUD Polish — Reset-View Default, Simplified Film & Diorama Transport, Corner Resize

**Goal:** Make the app open in the state its own Reset view produces, simplify the Film & Diorama play panel, and give every window corner resizing. UI-only: the master clock, the stage maths and the entity interaction contract are untouched.

### Deliverables

- **Default view = Reset view.** `useStageFrameLoop` takes an `initialCameraMode`; the app opens in `free` with the first reset request already pending (`seq: 1`), and `ObserverCameraRig` no longer overwrites that pose with the scripted one on mount. A refresh and `Reset view` now show the same camera. Saved layout, panel choice, opacity, view and 3D looks still persist.
- **Simplified Film & Diorama transport** (`src/ui/TransportStrip.tsx`): play/pause, replay from the start, speed as a popover (`0.5× / 1× / 1.5×`), mute, timecode, one scrub track, and a control that collapses the panel to the scrubber alone. Frame stepping is gone from this panel and stays in the Details view's Timeline header and on `[` / `]`. New `labeledPill` / `labeledPillActive` button tokens and an upward `transportPopover` layout token; new `VolumeIcon`, `VolumeMutedIcon` and `ChevronUpIcon`.
- **Corner resize for every window.** Pure `resizeRect` and `resizeFilmRect` in `src/ui/hudLayout.ts` anchor the opposite corner and stop at the stage edge; `HudPanel` renders a handle per corner (`nw` / `ne` / `sw` / `se`) and keeps its header controls above the top handles; the Timeline window is now resizable and stretches its lanes; the script window resizes in `Full script` too.

### Phase 8 Gate Checks (Must Pass)

- [x] **Build & Static Checks:** `tsc --noEmit` 0 errors, `oxlint src scripts tests` 0 errors and 0 warnings, `vitest run` 40 files / 306 tests, `npm run build` clean (742 modules, 40.82 kB CSS, 1,540.43 kB JS).
- [x] **Default-View Test (Vitest, new):** `tests/default-reset-view.test.ts` pins the loop's initial mode, the pending first reset request and the rig's mount guard.
- [x] **Corner Resize Tests (Vitest, new):** `tests/hud-resize.test.ts` (9 tests) — all four corners offered, opposite corner anchored, minimum size, stage-edge cap, film 16:9 from every corner, film min/max width, containment, and that all four windows are resizable.
- [x] **Transport Strip Contract (Vitest):** `tests/transport-strip.test.tsx` (8 tests) — the five controls, no frame-step buttons, closed speed menu, mute pressed state, and the compacted panel rendering only the scrubber and its expand control.
- [x] **Window Chrome (Vitest):** `tests/hud-window-controls.test.tsx` — a resizable window renders four handles, a window that does not resize renders none.
- [x] **Existing Contracts Re-Run:** `tests/zero-churn.test.ts`, `tests/single-clock.test.ts`, `tests/motion-policy.test.ts`, `tests/scale-adoption.test.ts`, `tests/film-host-wiring.test.ts` and `tests/hud-layout.test.ts` all green.
- [x] **Runtime Behaviour (in-app browser, `?clock=procedural`, 1280×720):**
  1. **Default view:** the camera view switch reads `Free Orbit` on first load and again after a reload, so `Reset view` and a refresh agree.
  2. **Transport:** the panel carries `Play`, `Replay from the start`, `Playback speed`, `Mute`, `Compact to the scrubber` and one scrub track; the speed popover lists `0.5× / 1× / 1.5×`, closes on selection and the trigger then reads `1.5×`; mute flips to `Unmute`; compacting leaves only the scrubber and its expand control, and expanding restores the five controls.
  3. **Corner resize:** film `se` (+40,+30) → `320×212` to `360×235` with the top-left corner anchored and 16:9 kept; `ne` (+40,+30) → `400×257` with the bottom edge anchored; `sw` (+40,+30) → `360×235` with the right edge anchored. Timeline `ne` (0,−40) → `230` to `270px` tall with the bottom edge anchored and lanes stretched `24` to `30px`. Inspector `ne` (−40,+30) → `280×290` with the left and bottom edges anchored. Expanded script `ne` (0,−40) → `600` to `640px` tall with the bottom edge anchored.
  4. **Persistence:** the dragged rectangles, the view and the panel choice survive a reload; `Reset HUD` restores the default arrangement (`film 320×212`, `timeline 760×230`).
- [x] **Read-Only Sibling Check:** `git status --porcelain` reports zero modifications in `stageplay`, `Screenplay-Sync` and `ScriptFlow`.
  - *Not verified:* YouTube playback (unchanged from Phases 2, 5, 6 and 7).

**Phase 8 Implementation Notes**

- The film window keeps its 16:9 lock: a corner drag is read from its horizontal travel, so a west corner also shortens the window when it narrows it. Growth is capped by the stage edge the anchored side is pinned to, which is why a film window parked at the left edge cannot grow leftwards.
- The compacted transport keeps one small expand control beside the scrubber; without it the panel could not be reopened.
- The expanded script size is session state: the layout store persists the compact rectangle and the dragged position, and the expanded size resets on reload.
- `TransportStrip` accepts optional controlled `compact` / `onCompactChange` props so the compacted markup is testable without a DOM.

---

## Phase 9: Transport Panel Polish — Stable Width, Single-Line Compact, Scrubber Dot

**Goal:** Stop the Film & Diorama play panel from changing width with the playback speed, make the collapsed panel a usable single-line scrubber, and give the playback scrubber a playhead dot. UI-only: the master clock, the stage maths and the entity interaction contract are untouched.

### Deliverables

- **Panel width is speed-independent.** `--container-transport-strip` was `min(560px,calc(100% - 2rem))`; the unspaced `-` inside `calc()` is invalid CSS, so the browser dropped the whole `width` declaration and the panel was sized by its content — `439px` at `0.5×` / `1.5×` and `424px` at `1×`, and `56px` with a `0px` track when collapsed. The token is now `min(560px, calc(100% - 2rem))`, and the speed trigger holds `min-w-20` so the rate label changing length shifts nothing.
- **Collapsed panel is one clickable line.** The compact panel uses `px-3 py-1` (32px tall) and keeps a full-width scrub track plus one small expand control, so any point on the track still seeks.
- **Scrubber dot.** A `data-transport-thumb="true"` wrapper (`pointer-events-none`, full track width, percentage translate — the same pattern as the timeline needle) carries the dot; `placeFill` writes its transform alongside the fill, so it never takes a click meant for the track.

### Phase 9 Gate Checks (Must Pass)

- [x] **Build & Static Checks:** `tsc --noEmit` 0 errors, `oxlint src scripts tests` 0 errors, `vitest run` 40 files / 308 tests, `npm run build` clean (742 modules, 41.12 kB CSS, 1,540.85 kB JS).
- [x] **Design-Token Guard (Vitest, new):** `tests/design-tokens.test.ts` rejects an unspaced operator inside any `calc()` in the container and spacing scales, so a dropped declaration cannot come back.
- [x] **Transport Strip Contract (Vitest):** `tests/transport-strip.test.tsx` — exactly one playhead thumb, a thumb that never takes a click, and a compact panel that keeps the thumb on a slim line.
- [x] **Runtime Behaviour (in-app browser, `?clock=procedural`, 1280×720):**
  1. **Width:** the panel measures `560px` at `0.5×`, `1×` and `1.5×`, and the speed pill `80px` at all three rates; height stays `70px`.
  2. **Dot:** the thumb reads `translateX(0%)` at `0s` and `translateX(50%)` with timecode `00:34.25` after a mid-track click.
  3. **Compact:** the collapsed panel is `560×32` with a `504px` clickable track; a click at 25% moved the dot to `translateX(25%)`; expanding restores `560×70` and the timecode.
- [x] **Read-Only Sibling Check:** `git status --porcelain` reports zero modifications in `stageplay`, `Screenplay-Sync` and `ScriptFlow`.
  - *Not verified:* YouTube playback (unchanged from Phases 2, 5, 6, 7 and 8).

**Phase 9 Implementation Notes**

- The dot is a dark fill with a surface ring, positioned by a full-width wrapper translated by percentage, so it needs no width measurement and stays exact while the panel resizes.
- The compact panel keeps one small expand control: without it the panel could not be reopened.
- `npm run compile` regenerates `src/design/tokens.generated.css`; `tests/design-tokens.test.ts` requires the committed CSS to stay byte-identical to a fresh emit.

---

## Phase 10: View Row on the Play Panel — Compact Horizontal Camera Controls

**Goal:** Move the camera view controls out of the diorama's corner and onto the play panel as one compact horizontal row, drop the film window's own view toggle and replay, and renumber the camera hotkeys. UI-only: the master clock, the stage maths and the entity interaction contract are untouched.

### Deliverables

- **One compact view row** (`src/ui/DioramaViewControls.tsx`): **Reset** (`1`), **Scripted** (`2`), **Orbit** (`3`), **Stage** (`4`) — single-word labels at `text-mini`, small icons, the key shown inside each button, and a hairline between Reset and the three views. New `segmentedItemMini` / `segmentedItemMiniActive` button tokens. The component carries no position of its own; its host docks it.
- **Docked above the play panel.** `TransportStrip` takes a `viewSlot` rendered above the panel's top-left corner inside the same wrapper, dropped when the panel collapses. `HudPanel` takes an `above` slot rendered outside the clipped window, so it moves, resizes and hides with the window (and flips below when the window is parked against the top of the stage); the Timeline window uses it in the Details view.
- **Film window slimmed.** `FilmPanel` no longer takes `isStagePov`, `onCompare` or `onReplay`; its header holds only the shared settings and close controls.
- **Hotkeys renumbered.** `1` resets the view (new `reset-view` action and `onResetView` handler), `2` / `3` / `4` pick Scripted / Free Orbit / Stage POV.

### Phase 10 Gate Checks (Must Pass)

- [x] **Build & Static Checks:** `tsc --noEmit` 0 errors, `oxlint src scripts tests` 0 errors, `vitest run` 40 files / 312 tests, `npm run build` clean.
- [x] **View Row Contract (Vitest):** `tests/diorama-view-controls.test.tsx` — one horizontal row of four buttons, single-word labels at `text-mini`, keys `1`–`4` in order, exactly one pressed view, Reset available in every mode.
- [x] **Hotkey Contract (Vitest):** `tests/keyboard-shortcuts.test.ts` — `1` resolves to `reset-view`, `2` / `3` / `4` to the three camera modes.
- [x] **Docking Contract (Vitest):** `tests/transport-strip.test.tsx` — the view row renders above the panel and disappears when compacted; `tests/hud-window-controls.test.tsx` — the above slot sits outside the window and stops taking input while the window is hidden; `tests/film-host-wiring.test.ts` — the film header carries neither the camera toggle nor replay.
- [x] **Existing Contracts Re-Run:** `tests/scale-adoption.test.ts`, `tests/motion-policy.test.ts`, `tests/hud-resize.test.ts`, `tests/default-reset-view.test.ts`, `tests/single-clock.test.ts` and `tests/zero-churn.test.ts` all green.
- [x] **Runtime Behaviour (in-app browser, `?clock=procedural`, 1280×720):**
  1. **Film & Diorama:** the row measures `338×28` at `x=360`, flush with the left edge of the `560px` play panel and `4px` above it; labels compute `10px`; compacting the panel removes the row and expanding restores it.
  2. **Details:** the row sits above the Timeline window (`x=260`, `4px` above), follows a title-bar drag of `(+40,+25)` and a `ne` resize of `(0,−40)` exactly, and stops taking input when the window is hidden; `Reset HUD` restores both.
  3. **Hotkeys:** `2` → Scripted, `3` → Orbit, `4` → Stage, `1` → Orbit at the fixed front view.
  4. **Film window:** its header exposes only `Reference film settings` and `Hide Reference film`.
  5. **Window chrome:** drag and corner resize still track the pointer after the panel wrapper change; the console carries no new warnings or errors.
- [x] **Read-Only Sibling Check:** `git status --porcelain` reports zero modifications in `stageplay`, `Screenplay-Sync` and `ScriptFlow`.
  - *Not verified:* YouTube playback (unchanged from earlier phases).

**Phase 10 Implementation Notes**

- `HudPanel` now renders an outer positioned wrapper that carries the transform, size and opacity, with the clipped window as its child; that is what lets the above slot escape the window's `overflow-hidden` while still moving and fading with it.
- The row is deliberately not part of the HUD's panel settings: it belongs to the play panel, so it inherits that panel's visibility and opacity.
- *Superseded by Phase 12:* reset moved to `R` and the cameras back to `1`–`3`.
- The row flips below its window when there is less than `32px` of room above, so a Timeline window parked at the top of the stage never loses its camera controls.

---

## Phase 11: Window Chrome — Shared Opacity Slider and Header Reset

**Goal:** Replace each window's settings menu with an opacity slider in its title bar, expose Reset as its own header button, and make the opacity one value shared by every window. UI-only: the master clock, the stage maths and the entity interaction contract are untouched.

### Deliverables

- **Opacity slider on every window** (`src/ui/OpacitySlider.tsx`, new `OpacityIcon`): a range input from 40 to 100 % in steps of 10, with the value shown in its tooltip and `aria-valuetext`. Its styling lives in `src/index.css` (`.obs-opacity-slider`), sized to the 22px header controls; the glyph hides below a 400px window so the window's own name keeps its room.
- **One shared value.** `hudLayout.ts` now exposes `HUD_OPACITY_MIN / MAX / STEP / DEFAULT` and `clampHudOpacity`, stores percent, and reads a fraction written by an earlier build as percent. The app shell owns the value and hands the same `opacity` / `onOpacityChange` to every window, so moving any slider moves them all; the HUD layer applies it once.
- **Reset as a header button**, next to the slider and the hide button. It resets that window alone.
- **Removed:** the per-window settings menu (`HudWindowMenu.tsx`), the per-window opacity store (`hudPanelSettings.ts`) and the master opacity row in the header Settings popover.

### Phase 11 Gate Checks (Must Pass)

- [x] **Build & Static Checks:** `tsc --noEmit` 0 errors, `oxlint src scripts tests` 0 errors, `vitest run` 40 files / 310 tests, `npm run build` clean.
- [x] **Window Chrome Contract (Vitest):** `tests/hud-window-controls.test.tsx` — every window carries the slider, reset and hide controls, the slider is a range input with the declared min / max / step, no window has a settings menu, and a window without chrome has none of it.
- [x] **Opacity Store Contract (Vitest):** `tests/hud-layout.test.ts` — the range and default, clamping, persistence, and the legacy-fraction read.
- [x] **Existing Contracts Re-Run:** `tests/scale-adoption.test.ts`, `tests/motion-policy.test.ts`, `tests/contrast.test.ts`, `tests/app-header.test.tsx`, `tests/hud-resize.test.ts` and `tests/default-reset-view.test.ts` all green.
- [x] **Runtime Behaviour (in-app browser, `?clock=procedural`, 1280×720):**
  1. **Chrome:** no window exposes a settings menu; each header shows the slider, `Reset <window>` and `Hide <window>`; the Settings popover no longer lists an opacity control.
  2. **Sync:** all four sliders read 100; a mid-track click on the film window's slider moved all four to 70, and one arrow-key step moved all four to 60, with the HUD layer following; the window did not move, so the slider never starts a drag.
  3. **Reset:** a `(+40,+25)` title-bar drag moved the Timeline window, and its Reset button put that window back at its default rectangle while the other three stayed where they were.
  4. **Persistence:** the value survived a reload; `Reset HUD` restored 100 % and the default arrangement.
  5. **Titles:** every window title stays on one line, none ellipsized, at the default window sizes.
- [x] **Read-Only Sibling Check:** `git status --porcelain` reports zero modifications in `stageplay`, `Screenplay-Sync` and `ScriptFlow`.
  - *Not verified:* YouTube playback (unchanged from earlier phases).

**Phase 11 Implementation Notes**

- The opacity moved from per-window state to one shell value, so the HUD layer applies it once and the windows no longer carry an opacity of their own; a hidden window is still fully transparent.
- The slider keeps the old floor (40 %) and adds finer steps, so no saved choice can become unreadable.
- Header space is tight at the smallest window widths, so the opacity glyph is the first thing to go below 400px, and window titles truncate rather than wrap.

---

## Phase 12: Reset on `R`, and the Film & Diorama Film Window

**Goal:** Move the reset shortcut to `R` and give the camera keys back to `1`–`3`, and give the Film & Diorama view its own film placement: bottom-left, a quarter of the stage wide. UI-only: the master clock, the stage maths and the entity interaction contract are untouched.

### Deliverables

- **Hotkeys.** `R` (or `r`) resolves to `reset-view`; `1` / `2` / `3` pick Scripted / Free Orbit / Stage POV; `4` is unbound. The view row shows `R`, `1`, `2`, `3`.
- **A second film rectangle.** `hudLayout.ts` gains `FILM_DIORAMA_WIDTH_RATIO` (0.25), `createDefaultFilmDioramaRect` (bottom-left, 16:9 plus the title bar, clamped to the film's own width limits) and its own load / save / clear. The app shell holds it beside the shared layout, clamps it on resize, routes the film window's commits and Reset to whichever view is on screen, and `Reset HUD` clears both.

### Phase 12 Gate Checks (Must Pass)

- [x] **Build & Static Checks:** `tsc --noEmit` 0 errors, `oxlint src scripts tests` 0 errors, `vitest run` all green, `npm run build` clean.
- [x] **Hotkey Contract (Vitest):** `tests/keyboard-shortcuts.test.ts` — `1` / `2` / `3` map to the three cameras, `r` and `R` to `reset-view`, `4` is unbound; `tests/diorama-view-controls.test.tsx` — the row shows `R`, `1`, `2`, `3`.
- [x] **Film Rectangle Contract (Vitest):** `tests/hud-layout.test.ts` — the Film & Diorama default sits bottom-left at a quarter of the stage width with the picture at 16:9, stays inside the stage at every tested size, and persists separately from the Details rectangle.
- [x] **Runtime Behaviour (in-app browser, `?clock=procedural`, 1280×720):** the film window opens bottom-left at 25 % of the stage width in Film & Diorama and top-left at its own size in Details; moving or resetting it in one view leaves the other untouched; the value survives a reload; `R` and `1`–`3` switch the views as labelled.
- [x] **Read-Only Sibling Check:** `git status --porcelain` reports zero modifications in `stageplay`, `Screenplay-Sync` and `ScriptFlow`.
  - *Not verified:* YouTube playback (unchanged from earlier phases).

**Phase 12 Implementation Notes**

- The two film rectangles are separate stores on purpose: the Details arrangement keeps its 320px top-left film, and the Film & Diorama arrangement keeps its bottom-left quarter-width film.
- At 25 % the film clears the centred play panel from about 1150px of stage width upwards; below that (the desktop gate allows 1024px) the film can touch the panel's left edge, because the film's own minimum width is 240px.

---

## Phase 13: Stage Camera Monitor Window

**Goal:** Add a floating window that always shows the 3D stage camera's point of view, so the observer can keep the main diorama in Scripted or Free Orbit while the shot plays, and measure what the window costs against a baseline captured before the change.

### Deliverables

- **A second canvas** (`src/stage/StageCamMonitorCanvas.tsx`, `src/stage/StageCamViewRig.tsx`): its own R3F `<Canvas>` mounting the shared scene through the stage camera. It never evaluates the frame — it reads `frameRef` and the committed `uiFrame`, so the master clock and the 60fps evaluator stay single-instance. `frameloop` is `always` while playing and `demand` while paused, `dpr` is capped at `[1, 1.25]`, and the background is opaque with the look's fog.
- **A non-interactive scene mount:** `BlueprintStageScene` gains `interactive` (default `true`); the monitor passes `false`, so it attaches no pointer handlers and publishes nothing on the shared hover channel.
- **The window** (`src/ui/StageCamPanel.tsx`): a `HudPanel` with `panelId="stagecam"`, the picture held at 16:9 through `resizeStageCamRect`, and the shared chrome (opacity slider, its own Reset, Hide).
- **Its own rectangle** (`src/ui/hudLayout.ts`): `STAGECAM_MIN_W / MAX_W` (240 / 720), `STAGECAM_WIDTH_RATIO` (0.25), `createDefaultStageCamRect` (bottom-right) and `load / save / clearStageCamRect` under `fof-hud-stagecam-rect-v1`. It is deliberately outside the shared arrangement, so showing it leaves the Details layout alone.
- **Wiring:** the app shell mounts it only in Film & Diorama and only while it is visible, `C` toggles it (`toggle-stagecam`), the Settings popover's HUD chip carries the `C` hint, and `createDefaultVisibility()` includes it so it is on by default.

### Phase 13 Gate Checks (Must Pass)

- [x] **Build & Static Checks:** `tsc --noEmit` 0 errors, `oxlint src scripts tests` 0 errors, `vitest run` 41 files / 325 tests, `npm run build` clean.
- [x] **Monitor Contract (Vitest):** `tests/stage-cam-monitor.test.ts` — the monitor never evaluates the frame, gates its loop on playback, mounts the scene non-interactive, reads the camera through the allocation-free gate, is mounted only while shown and only in Film & Diorama, and is a resizable 16:9 window with the shared chrome.
- [x] **Layout & Resize Contract (Vitest):** `tests/hud-layout.test.ts` — the default rectangle, its own persistence key and the new panel id; `tests/hud-resize.test.ts` — 16:9 plus the title bar from every corner, the 240 / 720 width stops, and the window never leaving the stage.
- [x] **Hotkey Contract (Vitest):** `tests/keyboard-shortcuts.test.ts` — `c` / `C` toggle the monitor; `1`–`3`, `r`, `v` and `h` are unchanged.
- [x] **Zero-Churn Contract (Vitest):** `tests/zero-churn.test.ts` audits every `useFrame` callback under `src/stage` and `src/hooks`, the monitor's rig included: no state setters, no per-frame allocations.
- [x] **Runtime Behaviour (in-app browser, `?clock=procedural`, 1280×720, blueprint look):**
  1. **Window:** opens bottom-right at a quarter of the stage width (320×212 on a 1280×672 stage) with the picture at 16:9, titled `Stage camera`, four resize handles, and `Reset Stage camera` / `Hide Stage camera` in its header.
  2. **It shows the shot, not the diorama:** with the diorama left in Free Orbit (whole set plus the camera frustum visible), the window shows the stage camera's framing.
  3. **Mount gating:** `C` hides it (2 canvases → 1, panel gone) and shows it again; in Details it is not mounted at all (1 canvas) and Film & Diorama mounts it again.
  4. **Resize and persistence:** a corner drag shrank it to the 240px minimum with the picture still 16:9 (canvas ratio 1.789), the rectangle survived a reload, and `Reset Stage camera` restored 320×212.
  5. **Zero idle GPU:** paused with the window mounted, 0 draw calls and 0 DOM mutations.
  6. **Console:** no errors; the only warning is R3F's own `THREE.Clock` deprecation, which now appears once per canvas instead of once.
- [x] **Performance (measured, see below):** the window adds ~45 % draw calls and ~2.8 ms of main-thread time per frame while playing, and nothing while paused.
- [x] **Read-Only Sibling Check:** `git status --porcelain` reports zero modifications in `stageplay`, `Screenplay-Sync` and `ScriptFlow`.
  - *Not verified:* YouTube playback (unchanged from earlier phases); the GPU-side cost of the second context (no GPU instrumentation here); frame pacing on an unloaded machine — this session ran at 18–25 fps with and without the window.

**Phase 13 Measurements**

Baseline, captured **before** the change (in-app browser, 1280×720, DPR 1, `?clock=procedural`, blueprint look, Film & Diorama, one canvas):

| State | fps | Frame p50 / p95 / max | Draw calls per frame | DOM mutations per s | Heap swing |
| --- | --- | --- | --- | --- | --- |
| Paused, idle | 75.1 | — | 0 | 0 | ~0.15 MB |
| Playing, 5.01 s | 64.5 | 13.4 / 26.7 / 80 ms | 101.4 (max 102) | 139 | 31.58 MB |
| Playing, textured stage and figures | — | p95 26.6 ms, max 39.9–53.4 ms | 100–101.8 | ~150 | 33.5–36.2 MB per 4 s |
| After pause | — | — | 0 | 0 | — |

After the change, three paired runs. Each pair loads the page fresh, plays 0–5 s with the window on, seeks back to 0, hides the window and plays the same 0–5 s again, so both halves cover the same shots:

| Metric | Window on | Window off | Delta |
| --- | --- | --- | --- |
| Diorama draw calls per frame | 82.5–82.7 | 82.5–82.7 | unchanged |
| Monitor draw calls per frame | 37.0–39.1 | — | +37–39 |
| Total draw calls per frame | 119.6–121.6 | 82.5–82.7 | +45 % |
| Main-thread JS per frame, p50 | 9.3 / 9.4 / 10.6 ms | 8.7 / 6.6 / 7.8 ms | +2.8 / +2.8 / +0.6 ms |
| Canvas pixels | 860k + 56.6k | 860k | +6.6 % |
| Paused, idle | 0 draw calls, 0 mutations, 75.6 fps rAF | 0 draw calls, 0 mutations | none |
| Heap swing while playing | 29.4–30.9 MB | 25.6–36.4 MB | no measurable difference |

- Frame intervals did not separate the two configurations (p50 26.7–27.5 ms on, 26.7–40 ms off): the machine was far more loaded than during the baseline capture, so absolute fps is not comparable to the baseline and only the paired delta is used.
- The diorama's own draw count also differs between the two sessions (101.4 at baseline, 82.5 here) because the shot and camera state differed, which is the second reason the baseline's absolute numbers are not a like-for-like reference for the post-change runs.
- The JS heap cannot show the second context's GPU-side cost: duplicated geometries and textures and a second shader compile at mount are real but unmeasured here.

**Phase 13 Implementation Notes**

- A second canvas was chosen over a single-canvas scissored pass after comparing both. The per-frame work is the same either way; the scissored pass would have coupled the picture to canvas coordinates and broken window opacity and auto-hide fades, rounded corners, drag invalidation and per-pass visibility, while the second canvas costs duplicated GPU resources, a second shader compile and a second rAF loop.
- The window is scoped to Film & Diorama with its own rectangle, because the shared Details arrangement has no free room at the 1024px minimum width; extending it there would need a default-layout rework.
- Unlike the film window, which stays mounted for the YouTube host, this window unmounts when hidden or in Details, so a hidden monitor costs no context, no textures and no loop.
- The scene is mounted non-interactive on purpose: `BlueprintStageScene` marks entities pickable regardless of handlers, so a second interactive mount would have published on the module-scope hover channel singleton.

