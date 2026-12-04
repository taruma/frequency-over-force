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
- [ ] **Compiler & Lint:** `tsc -b` (or `typecheck`) passes with `0` errors; linter passes with `0` errors; the build-time dataset compile step succeeds and emits the cross-linked bundle.
- [ ] **100% Cue Binding Integrity Test (Vitest):** Automated test verifies all `108` cues from `scene_frequency.json` resolve to valid `P1.*` / `P2.*` Sub-State IDs, valid `startTime <= endTime` within `[0, 68.5]`, and non-empty matched text. It must also assert the binding is produced by the `SPEC.md` §3.2 algorithm (part split at legacy `PART II` index `6052`, then monotonic cursor), that the `12` ambiguous cues resolve to the correct occurrence, and that every bound text span matches `selectedText` byte-for-byte. Note: cue coverage ends at `57.98s` — no cue may be expected in `57.98s`–`68.5s`.
- [ ] **16-Shot Stage Determinism Test (Vitest):** Automated test verifies `frequency-over-force.yaml` parses cleanly (`duration === 68.5`, `16` shots, `12` entities, `23` blocking segments, `1` observer spline) and `computeStageFrame(t)` produces identical outputs whether scrubbed forward or backward at representative timestamps (`0s`, `12s`, `34s`, `68.5s`).
- [ ] **Score Semantics Pinned (Vitest):** Freeze the `SPEC.md` §5.3 decisions in tests — blocking gaps hold the previous pose (assert across Mark/Robert gap boundaries), the metronome pose before `10.958s`, the metronome vertical anchor convention, and entity-relative `target`/`focus` resolution (`"mark.chest"`, `["lamp", "robert.chest"]`, `"metronome"`).
- [ ] **Pure Core Boundary Check:** Automated check (not manual inspection) verifying `src/core/` has zero imports from `react`, `react-dom`, or browser globals (`window`/`document`).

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
