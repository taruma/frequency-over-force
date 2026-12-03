# PROMPT.md — Kickoff Prompt for External Platform / Reasoning Model

Use this prompt when starting generation inside `github/frequency-over-force`:

---

> Read `AGENTS.md`, `SPEC.md`, and `BUILD_PHASES.md` in this repository first.
>
> You are building **Frequency Over Force**, a dedicated, single-project interactive 3D playback observatory combining:
> - **YouTube video playback** (`9yeuOPMfxPY`, `68.5s`),
> - **StageFlow's** stateless 3D stage/camera choreography & 60fps extrapolated `MediaClockDriver`,
> - **SceneFlow's** temporal cue-matching & multi-track timeline, and
> - **ScriptFlow's** canonical `v0.4.0` Auteur Script presentation (`Macro-Block`, `Macro-State`, `->`-chained `Sub-State`).
>
> **Important Rules:**
> 1. You have read-only access to the sibling repos (`stageflow`/`stageplay`, `sceneflow`/`Screenplay-Sync`, `scriptflow`/`ScriptFlow`). Inspect the exact files listed in `SPEC.md` to understand their math, data structures, and *Frequency Over Force* assets—**never modify anything in those sibling repos**.
> 2. **Single-project only:** Do not add project loaders, libraries, file importers, `IndexedDB`, or script/YAML/cue editors. Pre-compile and cross-link the *Frequency Over Force* assets cleanly.
> 3. **Performance is non-negotiable:** Follow the Option 1 YouTube + pure WebGL architecture, single `MediaClockDriver`, 2-tier 60fps imperative (`useFrame`) vs. ~10Hz React UI updates, `frameloop="demand"` on pause, and zero per-frame allocations.
> 4. **Creative problem-solving:** `SPEC.md §4` intentionally leaves spatial layout ergonomics, pause-time inspection UX, bidirectional 3D-entity/cue interaction, and visual presentation open for you to design thoughtfully. Propose your architecture & design choices cleanly before coding.
> 5. **Strict Phase Gates:** Follow `BUILD_PHASES.md` sequentially. At the end of each phase, run and report every required automated test, typecheck, lint, and behavioral/performance gate check before moving to the next phase.
