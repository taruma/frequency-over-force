# SPEC.md — Frequency Over Force: Problem Space, Reference Map & Data Reality

This specification defines **what** we are building, **where** the existing *Frequency Over Force* assets and mechanics live across the three sibling repositories, and **what the data actually contains**.

> [!IMPORTANT]
> This is a living contract, not a build plan. `§3.2`, `§5.2` and `§5.3` are cited from source comments, test names and two HUD strings, so keep the section numbers stable when editing. The answers to the open design questions in §4 live in [`UI_PHILOSOPHY.md`](UI_PHILOSOPHY.md) and [`ARCHITECTURE.md`](ARCHITECTURE.md); what shipped when lives in [`BUILD_HISTORY.md`](BUILD_HISTORY.md).

---

## 1. Product Vision: Interactive 3D Playback Observatory

The goal is a unified, deeply responsive playback experience for ***Frequency Over Force*** (`68.5s`, YouTube ID `9yeuOPMfxPY`) where three perspectives run in lockstep:

1. **The Film (YouTube Video):** Playing in a persistent DOM viewport (collapsible/resizable without resetting playback).
2. **The Script & Cues (SceneFlow + ScriptFlow Mechanics):** Synchronized Auteur Script `v0.4.0` (`[INTENT]`, `[LOGIC]`, `[AESTHETIC]`, `[OPENING]`, `[EXECUTION]` Macro-States `S_n` and `->`-chained Sub-States) illuminated in real time by temporal cues (`shot`, `action`, `audio`, `dialogue`, `environment`) and tracked on a multi-track timeline.
3. **The 3D Stage (StageFlow Mechanics):** Interactive 3D lecture hall diorama (elevated stage riser, chalkboard, mahogany desk, metronome, floor spike marks, Mark & Robert directional mannequins, Stage Camera frustum/focus rig, Observer Camera).

### Why "Interactive" Matters Most When Paused
Pausing is where the user explores the craft of the scene:
- **Pause $\to$ Free 3D Orbit:** Pausing automatically unlocks free camera orbit around the 3D stage (with instant `0ms` cuts between **Scripted Observer**, **Free Orbit**, and **Stage Cam POV**).
- **Active Cue Snapshot:** At any paused timestamp `t`, all overlapping cues active at `t` remain surfaced and inspectable.
- **Bidirectional Cross-Inspection:**
  - Clicking a **Cue** or **Script Sub-State** jumps to (or loops) its time window and optionally focuses/orbits the 3D view onto the relevant subject or camera setup.
  - Clicking a **3D Entity** (e.g., `mark`, `robert`, `metronome`, `desk`, or the `stage_camera` frustum) surfaces its active cues at `t`, highlights the matching Sub-States in the script, and displays its live blocking/optical state.
- **Frame-Accurate Scrubbing:** Scrubbing and `[` / `]` frame-stepping while paused update the 3D stage, active cues, and script state at `0ms` latency.

---

## 2. Source Assets & Sibling Repository Reference Map

> [!IMPORTANT]
> Inspect the three sibling repositories **read-only**. Paths below are relative to each repository root (folder names may appear locally as `stageplay`, `Screenplay-Sync`, and `ScriptFlow`).

### 2.1 Existing *Frequency Over Force* Data Files

| Asset | Sibling Repo & Exact Path | Key Contents |
| :--- | :--- | :--- |
| **Auteur Script (`v0.4.0`)** | **ScriptFlow**: `src/data/examples/scriptflow_frequency-over-force.json` | 2 scripts (`Frequency Over Force - Part 1` and `Part 2`) with `[INTENT]`, `[LOGIC]`, `[AESTHETIC]`, `[OPENING]`, `[CONTINUITY PROTOCOL]`, and `[EXECUTION]` `->` chains. **Verified:** `scripts[]` is ordered `[Part 2, Part 1]` and `activeScriptId` points at Part 2 — never rely on array order. Part 1 blocks: `[INTENT]`, `[LOGIC]`, `[AESTHETIC]`, `[OPENING]`, `[EXECUTION]` (`11` `[CAM nn]` setups, `50` `->`). Part 2 blocks: `[INTENT]`, `[CONTINUITY PROTOCOL]`, `[EXECUTION]` (`12` `[CAM nn]` setups, `50` `->`) — Part 2 has **no** `[AESTHETIC]` or `[OPENING]`. |
| **Temporal Cues & Media** | **SceneFlow**: `public/examples/scene_frequency.json` | `youtubeId: "https://www.youtube.com/watch?v=9yeuOPMfxPY"`, `108` cues across 5 categories (`shot`, `action`, `audio`, `dialogue`, `environment`), `startTime`/`endTime` + `startIndex`/`endIndex`. **Verified:** the category field is named **`type`**, not `category` (`action` 60, `dialogue` 19, `audio` 17, `shot` 10, `environment` 2). Cue coverage is **`0.0s`–`57.98s` with no internal gaps** — *not* `0.0s`–`68.5s` (see §5.2). Offsets are internally consistent: `scriptText[startIndex..endIndex]` reproduces `selectedText` for all `108` cues. Also present: `settings` (per-type lead/lag, see §5.3) and `colorClass` (SceneFlow Tailwind classes — replace with this app's own palette). |
| **3D Choreography Score** | **StageFlow**: `src/scores/studies/frequency-over-force.yaml` | `68.5s` duration, `16` shots (`shot-01`..`shot-16`), `12` entities (`mark`, `robert`, `stage_riser`, `chalkboard`, `desk`, `papers`, `lamp`, `metronome`, 4 floor spike marks), camera rigs & DoF optics. **Verified — two sections this table previously omitted:** `blocking` (`23` segments: `12` Mark, `9` Robert, `2` metronome) and `observer_shots` (one continuous `spline`, `0.0s`–`68.5s`, no cuts). `computeStageFrame(t, score)` requires both. Each shot also declares `entities: { <id>: { highlighted, note } }` and entity-relative camera anchors (`target: "mark.chest"`, `target: ["lamp", "robert.chest"]`, `focus: "metronome"`). |

The **vendored copies** under `data/source/` are named for the tool of origin — `scriptflow_frequency-over-force.json`, `sceneflow_frequency-over-force.json`, `stageflow_frequency-over-force.yaml` — and are byte-identical to the sibling-repo files above. SceneFlow's cue file and ScriptFlow's script library look alike by name but are different structures: the cue file carries `scriptText` plus `108` timed cues, the script library carries two `rawText` scripts.

### 2.2 Engineering Mechanics to Study in Each Repo

1. **StageFlow (`stageplay`) — Clock, 60fps Loop & 3D Diorama:**
   - **Media Clock:** `docs/MEDIA_CLOCK_AND_SYNC_SPECIFICATIONS.md`, `src/media/mediaTypes.ts`, `src/media/youtubeMediaDriver.ts`, `src/media/html5MediaDriver.ts`, `src/hooks/useMediaClock.ts`.
   - **Dual-Tier 60fps Loop:** `src/hooks/useStageFrameLoop.ts` (`frameRef` imperative updates + `~95ms` React snapshot + `frameloop="demand"` idle pause gate).
   - **Stateless Kinematics & Optics:** `docs/STAGEFLOW_SCRIPT_SPECIFICATION.md`, `src/core/frameEngine.ts`, `src/core/scoreParser.ts`, `src/core/shotPoseEvaluator.ts`, `src/core/entityEngine.ts`, `src/core/cameraRigEvaluator.ts`, `src/core/dofEvaluator.ts`, `src/core/trajectoryChain.ts`, `src/core/opticsMath.ts`.
   - **3D Components:** `src/stage/DioramaCanvas.tsx`, `src/stage/BlueprintStageScene.tsx`, `src/stage/DirectionalMannequin.tsx`, `src/stage/ObserverCameraRig.tsx`, `src/stage/StageCameraRig.tsx`, `src/stage/StageCameraFocusRig.tsx`, `src/stage/StageCamMonitorCanvas.tsx`.
   - *Skip:* YAML editor drawer, `IndexedDB` persistence, storyboard/video exporters, multi-score catalog.

2. **SceneFlow (`Screenplay-Sync`) — Temporal Cues & Multi-Track Timeline:**
   - **Cue Logic:** `src/types/script.ts`, `src/lib/cueUtils.ts` (`isCueActive`, `findActiveCue`, `findActiveCues`, `filterCues`, `getCueTimingOffsets`).
   - **Timeline Mechanics:** `src/components/active-highlights/views/HighlightTimelineView.tsx` and `src/components/active-highlights/timeline/useSmoothTimelineTime.ts` (adapt the timeline playhead needle to read directly from StageFlow's single `MediaClockDriver` `ref` instead of spawning a second clock).
   - *Skip:* `RawCuesModal`, `RawScriptModal`, `useCueEditor.ts`, `useCueAlignment.ts`, legacy `[[STAGING]]` / `[<BRIEF>]` parser.

3. **ScriptFlow (`ScriptFlow`) — Auteur Script `v0.4.0` Presentation Mechanics:**
   - **Grammar & Vocabulary:** `docs/GRAMMAR_CONTRACT.md`, `docs/GLOSSARY.md` (`Macro-Block`, `Macro-State` `S1..Sn`, `Sub-State` `S1.1..`, `[CAM]`, `[BLOCK]`, `[ACT]`, `Speaker says (delivery) {line}`, `<foley>`, `(score)`, `【text】`, `[STATE OUT]`).
   - **Pure Parser & Clause Tokenizer:** `src/core/types.ts`, `src/core/parser.ts`, `src/core/highlighter.ts`, `src/core/extractor.ts`, `src/core/ir.ts`.
   - *Skip:* Undo/redo history, serializer/patch engine, linter, AI assistant/Gemini services, script library.

---

## 3. Core Engineering Problem to Solve: Unified Static Data Bridge

The existing *Frequency Over Force* files have three subtle mismatches that the implementation must reconcile cleanly at compile/init time:

1. **Part 1 + Part 2 Continuity:** `scriptflow_frequency-over-force.json` stores Part 1 and Part 2 as two separate script entries (in **reverse** order — `[Part 2, Part 1]`), whereas `sceneflow_frequency-over-force.json` and `stageflow_frequency-over-force.yaml` run continuously across the film. Merge Part 1 and Part 2 into one continuous canonical `v0.4.0` timeline (`P1.S1..P1.S11` followed by `P2.S1..P2.S12`), preserving each Part's Staging Macro-Blocks. Part 1 has `[INTENT]`, `[LOGIC]`, `[AESTHETIC]`, `[OPENING]`, `[EXECUTION]`; Part 2 has only `[INTENT]`, `[CONTINUITY PROTOCOL]`, `[EXECUTION]` — do not synthesize the missing blocks. Sort explicitly by part, never by array order. The film timeline is `0.0s`–`68.5s`, but **cue coverage stops at `57.98s`** (see §5.2).
2. **Legacy Cue Offsets $\to$ Sub-State Snapshot IDs:** `sceneflow_frequency-over-force.json`'s `108` cues reference character offsets (`startIndex`, `endIndex`) inside the older `[[STAGING]]` / `[<BRIEF>]` string. Build a deterministic reconciliation/mapping pass (verified by unit tests!) so **every one of the `108` cues** binds cleanly to a canonical ScriptFlow Sub-State ID (`P1.S1.2`, etc.) **plus** optional local character offsets within that Sub-State when a cue highlights a sub-phrase (like `(sharp exhalation)` inside dialogue).

   **Verified shortcut — this is substring anchoring, not fuzzy matching.** All `108` `selectedText` values occur **verbatim** in the concatenated v0.4.0 text, so no approximate matching is needed. `12` cues are still ambiguous (`2`–`3` occurrences each) because Part 1 and Part 2 reuse identical camera language (e.g. `"EWS, wide stage center, static axis"` appears `3×`). Resolve deterministically:

   - **Step 1 — Part split from legacy offsets.** The legacy `scriptText` contains `PART I` at index `141` and `PART II` at index `6052`. A cue with `startIndex < 6052` searches **Part 1's** `rawText` only; `startIndex >= 6052` searches **Part 2's** only.
   - **Step 2 — Monotonic cursor within a Part.** Walk that Part's cues in ascending `startIndex` order, advancing a cursor through the Part's `rawText` and taking the **first** occurrence at or after the cursor. This resolves the remaining in-Part duplicates.
   - **Step 3 — Sub-State span.** Map the matched `[start, end)` range onto the Sub-State(s) it overlaps; record `subStateId` plus local offsets, and flag any cue whose span crosses a Sub-State boundary.
   - **Step 4 — Assert, don't warn.** Prefer a **build-time** compile step that fails the build if any of the `108` cues fails to bind, so the Phase 1 "100% cue binding" gate is enforced by CI permanently rather than by a one-time test.
3. **3D Entity & Camera Links:** Enrich the compiled dataset with clean cross-references connecting cues/Sub-States and StageFlow shots (`shot-01`..`shot-16`) to 3D entities (`mark`, `robert`, `metronome`, `desk`, `stage_camera`). Two facts shape this: (a) each shot already declares `entities: { <id>: { highlighted, note } }` and entity-relative `target`/`focus` anchors, so shot→entity links can be **lifted from the score** rather than authored; (b) the `10` `shot` cues are **script camera descriptions, not the `16` coverage cuts** — the timeline needs both tracks, and the cue→shot bridge must be derived (e.g. by time overlap), never assumed 1:1.

---

## 4. Design Questions the Spec Left Open

These four questions were deliberately left open, to be answered while honoring [`AGENTS.md`](../AGENTS.md). They stay here because the constraints they carry still bind the app.

1. **Spatial Composition (3D Hero + YouTube + Script + Timeline):**
   - How should the pure WebGL 3D stage, the DOM YouTube player (Option 1), the Auteur Script `v0.4.0` reader, and the multi-track cue timeline share the viewport so the user feels inside a cohesive 3D observatory without cramped panels or hidden information?
   - How can the user collapse, float, resize, or spotlight any layer (e.g., Stage Cam POV PiP vs. YouTube video comparison) **without ever unmounting the YouTube `<iframe>`**?
2. **Pause-Time Interactive Playground UX:**
   - What is the cleanest, most intuitive way to present **all concurrent active cues** at a paused timestamp `t` (e.g., when a `shot`, `action`, `dialogue`, and `audio` cue overlap simultaneously)?
   - How should clicking a 3D mannequin (`mark`, `robert`), prop (`metronome`, `desk`), or `stage_camera` frustum feel in 3D space (selection rings/highlights, floating vs. docked inspection cards, smart camera framing, cue-loop triggers)?
   - How can you visualize Auteur Script `->` Sub-State chains so the user immediately sees *which Sub-State inside `S_n`* is firing right now, and how that compares against the 3D shot boundary on the timeline?
3. **Visual Hierarchy & Accessibility:**
   - Design a clear, theme-coherent visual encoding for the cue categories (`shot`, `action`, `audio`, `dialogue`, `environment`) and Auteur Script tokens (`[CAM]`, `[BLOCK]`, `[ACT]`, `{dialogue}`, `<foley>`, `[STATE OUT]`) so neither the 3D viewport nor the script becomes visually noisy.
     - **Resolved.** Cue categories and script tokens share one colour language — `shot` → continuity, `action` → logic, `audio` → aesthetic, `dialogue` → the dialogue token, `environment` → opening — so a cue badge, its timeline bar and the matching script token are the same hue, and a resting cue bar uses the category's outline tone while an active one uses its text tone. The palette, the contrast floors and the structural-hairline exemption are in [`UI_PHILOSOPHY.md`](UI_PHILOSOPHY.md) §9.
4. **Clean Internal Architecture:**
   - Choose the cleanest module boundaries, state containers, and build-time vs. startup compilation pipeline for this single-project app—keeping `src/core/` 100% pure and testable.

**Where the answers live:** spatial composition and pause-time UX → [`UI_PHILOSOPHY.md`](UI_PHILOSOPHY.md); module boundaries, state containers and the compile pipeline → [`ARCHITECTURE.md`](ARCHITECTURE.md); vocabulary → [`GLOSSARY.md`](GLOSSARY.md).

---

## 5. Verified Data Reality & Open Semantics (Source Audit)

The facts below were measured directly from the three source files and the live YouTube metadata. **They supersede any conflicting statement earlier in this document.**

### 5.1 Verified Facts

| Item | Measured value |
| :-- | :-- |
| YouTube `9yeuOPMfxPY` | `lengthSeconds = 69`; score `duration: 68.5` is consistent |
| Cues | `108`; category field is `type`; `action` 60, `dialogue` 19, `audio` 17, `shot` 10, `environment` 2 |
| Cue time coverage | `0.0s`–`57.98s`, **no internal gaps**; `57.98s`–`68.5s` has **zero** cues |
| Cue offsets | `108/108` reproduce `selectedText` exactly from the legacy `scriptText` |
| Cue text → v0.4.0 | `108/108` verbatim matches; `12` ambiguous (`2`–`3` occurrences) |
| Legacy part markers | `PART I` @ index `141`, `PART II` @ index `6052` |
| ScriptFlow parts | Part 1: `11` `[CAM nn]`, `50` `->`; Part 2: `12` `[CAM nn]`, `50` `->`; array order `[Part 2, Part 1]` |
| Score shots | `16`, contiguous `0.0s`–`68.5s`; `shot-16` = "Fade & Title" (`57.250`–`68.500`) |
| Score entities | `12` (`2` characters, `6` props, `4` floor spike marks) |
| Score `blocking` | `23` segments (`12` Mark, `9` Robert, `2` metronome) |
| Score `observer_shots` | `1` continuous spline (`0.0s`–`68.5s`), no cuts |

### 5.2 The Cue-Free Tail (`57.98s`–`68.5s`)

The final `10.5s` of the film is `shot-16` ("Static wide tableau holding as the scene fades to black and title card"), which is why no cues exist there. Treat this as a **first-class UI state, not an edge case**: the script reader, active-cue inspector, and timeline all need a designed "no active cues / fade & title" presentation, and the Phase 3 `findActiveCues` edge tests must cover it.

### 5.3 Open Semantics to Pin Before Porting

These cannot be inferred from the data alone. Confirm each against the sibling implementation (`stageplay`'s `entityEngine` / `shotPoseEvaluator` / `cameraRigEvaluator`, `Screenplay-Sync`'s `cueUtils`), then freeze the answer in a unit test.

1. **Blocking gaps = hold-last-pose?** Blocking segments do not tile the timeline. Mark has gaps at `1.600`–`2.417`, `4.800`–`5.500`, `8.500`–`13.600`, `16.200`–`20.000`, `23.600`–`27.800`, `30.000`–`39.375`, `41.500`–`42.417`, `47.167`–`51.292`, `52.800`–`68.500`; Robert at `13.600`–`17.400`, `24.000`–`27.625`, `30.200`–`34.833`, `37.000`–`37.800`, `39.375`–`47.167`, `51.292`–`68.500`. The evaluator must hold the previous pose across every gap or the stage will snap.
2. **Metronome before `10.958s`.** The metronome has no blocking segment before `10.958s`, so it renders at its base pose `[1.65, 1.48, -0.20]` — floating at chest height beside Robert for the first `~11s`, while the film has Robert holding it. Decide whether to accept this or derive a carry pose.
3. **Metronome vertical anchor.** The "placed on desk" pose is `y = 1.22`, exactly the desk top, while the metronome's `size.y = 0.28`; the "carried" pose is `y = 1.48`. If entity positions are center-anchored, the placed metronome sinks `0.14m` into the desk. Confirm the anchor convention before porting geometry.
4. **SceneFlow `settings` lead/lag.** `sceneflow_frequency-over-force.json` ships per-type offsets (`general` `±0.5s`, `dialogue` `before 0.2 / after 1.0`, all others `0`). Applying them widens every cue window, increases overlap, and pushes the last cue past `57.98s`. Decide explicitly whether the observatory uses raw `startTime`/`endTime` or offset windows, and keep that choice consistent across the timeline, inspector, and `findActiveCues`.
5. **Entity-relative anchors.** `target`/`focus` values such as `"mark.chest"`, `"robert.eyes"`, `"metronome"`, and the weighted pair `["lamp", "robert.chest"]` need a resolver over entity transforms (including `target_offset`). Port or re-implement this rather than special-casing per shot.
6. **Shot cue ↔ shot mapping.** `10` `shot` cues vs `16` shots: derive the relationship by time overlap and expose it as data, so the timeline can render both tracks without implying a false 1:1 correspondence.

### 5.4 Resolved in Phase 1 (pinned by tests)

| §5.3 item | Resolution | Pinned by |
| :-- | :-- | :-- |
| 1. Blocking gaps | Gaps **hold the last finished pose**, and the frame is labelled with a synthetic `hold:<cueId>` cue. Verified for Mark (`8.5s`–`13.6s`) and Robert (`13.6s`–`17.4s`). | `tests/score-semantics.test.ts` |
| 2. Metronome before `10.958s` | Falls back to the entity definition pose `[1.65, 1.48, -0.20]`. Because positions are base-anchored its body spans `y = 1.48`–`1.76` — hand height beside Robert, matching the film — so **no carry pose is needed**. | `tests/score-semantics.test.ts` |
| 3. Vertical anchor | Entity `position` is the **base**, not the center: sub-anchors resolve to `position.y + height × ratio`, and a prop's default ratio is `0.5`. The placed metronome (`y = 1.22`) therefore rests exactly on the desk top (`0.30 + 0.92`) — **no sinking**. | `tests/score-semantics.test.ts` |
| 5. Entity-relative anchors | `mark.chest`, `["lamp", "robert.chest"]` and `focus: "metronome"` resolve through `cameraTargetResolver`; multi-entity targets land between the referenced entities. | `tests/score-semantics.test.ts` |
| 6. Shot cue ↔ shot | Derived by **time overlap** (`cue.shotIds`, `shot.cueIds`, `shot.subStateIds`); never assumed 1:1. | `tests/cue-binding.test.ts` |
| 4. SceneFlow lead/lag | **Still open.** The compiled dataset stores raw `startTime`/`endTime` *plus* the verbatim `settings` block, so Phase 3 can decide. Nothing applies offsets yet. | — |
