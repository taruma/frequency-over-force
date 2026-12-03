# AGENTS.md — Frequency Over Force (Interactive 3D Playback Observatory)

This document defines the non-negotiable engineering, performance, and architectural rules for building **Frequency Over Force** in this repository (`github/frequency-over-force`).

---

## 1. Mission & Product Scope

**Frequency Over Force** is a single-film, interactive 3D playback observatory combining:
- **YouTube Video Playback** (YouTube ID `9yeuOPMfxPY`, `68.5s`),
- **3D Stage & Camera Choreography** (from **StageFlow**),
- **Cue-Time Synchronization & Timeline** (from **SceneFlow**), and
- **Auteur Script `v0.4.0` Presentation Mechanics** (from **ScriptFlow**).

### Hard Scope Boundaries
- **Single Project Only:** Dedicated exclusively to *Frequency Over Force*. Do **not** build multi-project libraries, project switchers, file import/export modals, `IndexedDB` score storage, or YAML/JSON/Script authoring editors.
- **Interactive Playback Observatory:** The app is an interactive inspection experience—**not** a passive video player and **not** an authoring IDE.
- **Read-Only Reference Policy:** You have access to the sibling reference repositories (`stageflow`/`stageplay`, `sceneflow`/`Screenplay-Sync`, `scriptflow`/`ScriptFlow`). Inspect them **strictly read-only** to understand mechanics, math, and existing assets. **Never modify any file outside `frequency-over-force`.**

---

## 2. Non-Negotiable Architecture & Performance Invariants

1. **YouTube Placement — Hybrid DOM + Pure WebGL (Option 1):**
   - Never attempt `THREE.VideoTexture` on a YouTube `<iframe>` (blocked by browser CORS/iframe sandboxing) and avoid `CSS3DRenderer` iframe-in-3D-plane pointer/compositing overhead.
   - Render the 3D stage in a **pure WebGL `<canvas>`** and render the YouTube `<iframe>` as a **single persistent, hardware-accelerated DOM viewport** (docked/floating over or beside the 3D canvas).
   - Never unmount/remount the YouTube DOM element when switching camera modes or collapsing/expanding panels; toggle visibility/sizing via CSS only so clock continuity and audio never break.

2. **Single Master Clock (`MediaClockDriver` Pattern):**
   - Run **one** clock (`performance.now()` drift-corrected 60fps extrapolation around the YouTube IFrame API, with synchronous optimistic seek anchoring for `0ms` scrub latency).
   - Never run a second independent timer for cues or script scrolling; the 3D stage, timeline playhead, active cues, and script state must all read from the exact same time source.

3. **Two-Tier 60fps Render Engine (Zero Per-Frame React Re-Renders):**
   - **Tier 1 (60fps Imperative Hot Path):** Inside R3F `useFrame` / `requestAnimationFrame`, mutate Three.js `Object3D` transforms, camera matrices, and the timeline playhead needle via `ref`s. **Never call React `setState(currentTime)` every frame.**
   - **Tier 2 (~10Hz + Event-Boundary UI Path):** Throttle React UI state updates (active cue badges, script auto-scroll, timecode HUD, entity telemetry) to `~95ms` intervals during continuous playback, firing immediately on discrete boundaries (cue enter/exit, shot cut, play/pause, manual seek/step).

4. **Zero Idle GPU Burn (`frameloop="demand"` When Paused):**
   - Switch the Three.js canvas to `frameloop="demand"` whenever paused, invalidating frames only on user orbit drag, pointer interaction, scrub/frame-step, resize, or camera mode change.

5. **Pre-Compiled, Pre-Sorted Static Data (Zero Per-Frame Allocations):**
   - Parse and cross-link the *Frequency Over Force* Auteur Script, SceneFlow cues, and StageFlow 16-shot YAML **once** at build time or app initialization.
   - Pre-sort cues by `startTime`, index Sub-States by deterministic ID (`P1.S1.1`, etc.), and reuse scratch `THREE.Vector3` / `Quaternion` instances inside 60fps evaluators.

6. **Decoupled Pure Core (`src/core/`):**
   - Keep parsing, cue matching, cross-linking, and 3D kinematics (`computeStageFrame(t, score)`) in pure TypeScript with **zero** React, DOM, or browser API imports so everything can be unit-tested deterministically.

---

## 3. Verification Discipline (Phase Gate Checks)

Build in phases as defined in [`BUILD_PHASES.md`](BUILD_PHASES.md). **Do not advance to the next phase** until every automated test, static check (`tsc -b`, lint), and behavioral/performance gate check in the current phase passes.
