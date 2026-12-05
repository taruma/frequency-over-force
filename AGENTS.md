# AGENTS.md — Frequency Over Force Engineering Contract

Operational single source of truth for agents and engineers working in this repository. Read the relevant `docs/*.md` contract before proposing or editing code, and check [`docs/GLOSSARY.md`](docs/GLOSSARY.md) whenever script, stage or cue vocabulary appears in a request.

### Canonical documentation

| Document | Purpose |
| :-- | :-- |
| [`README.md`](README.md) | Product overview, how to run it, keyboard shortcuts, documentation sitemap, known limitations. |
| [`docs/SPEC.md`](docs/SPEC.md) | Problem space, sibling-repo reference map, the cue-binding algorithm (§3.2) and the verified data reality (§5). **Section numbers are cited from source comments, tests and HUD strings — keep them stable.** |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Layering, directory map, the single clock, the two-tier frame engine, the pure core, the dataset pipeline, and the audits that hold each invariant. |
| [`docs/UI_PHILOSOPHY.md`](docs/UI_PHILOSOPHY.md) | Layout, window chrome, pointer contract, camera views, play panel, motion language, colour and contrast policy. |
| [`docs/GLOSSARY.md`](docs/GLOSSARY.md) | Vocabulary: Auteur Script `v0.4.0`, StageFlow score, SceneFlow cues, runtime and interface terms. **Read first** for domain language. |
| [`docs/HELP.md`](docs/HELP.md) | The user-facing how-to the header's `?` button renders in its modal; bundled into the app by Vite's `?raw` import. |
| [`docs/BUILD_HISTORY.md`](docs/BUILD_HISTORY.md) | Condensed record of the 13 completed phases: what shipped and what was measured. |

---

## 1. Scope boundaries

- **Single project only.** This repository is dedicated to *Frequency Over Force* (YouTube `9yeuOPMfxPY`, `68.5s`). Do **not** build multi-project libraries, project switchers, file import/export modals, `IndexedDB` score storage, or YAML/JSON/script authoring editors.
- **An observatory, not an editor.** It is an interactive inspection experience — not a passive video player and not an authoring IDE.
- **Read-only references.** The sibling repositories (`stageplay`, `Screenplay-Sync`, `ScriptFlow`) may be inspected to understand mechanics, maths and assets. **Never modify any file outside `frequency-over-force`.**

## 2. Where code belongs

| Directory | Ownership and rules |
| :-- | :-- |
| `src/core/` | **100% pure TypeScript**: stage evaluation, script parsing, cue resolution, cross-links, dataset compilation. Zero React, DOM, three or browser imports. |
| `src/design/` | Pure design values and the pure CSS renderer. Same rules as `src/core`; emits `tokens.generated.css`. |
| `src/media/`, `src/hooks/` | The `MediaClockDriver` implementations and the frame loops. The only place a driver or a timer may be created. |
| `src/stage/` | React Three Fiber diorama, rigs, picking, textured look, stage-camera monitor. Imperative 60fps contract; no CSS motion of its own. |
| `src/ui/` | HUD windows, layout store, preferences, formatting. Browser APIs only behind guarded calls. |
| `src/generated/` | Emitted by `npm run compile`; never hand-edited. |
| `data/source/` | The three vendored source assets; read-only inputs to the compiler. |
| `scripts/` | Build-time compilation only. |
| `tests/` | Vitest suites and Node-only helpers. |

## 3. Non-negotiable invariants

1. **YouTube placement — hybrid DOM + pure WebGL.** Never `THREE.VideoTexture` on a YouTube `<iframe>`, and no `CSS3DRenderer` iframe-in-3D. The stage is a pure WebGL canvas; the iframe is one persistent DOM viewport. Never unmount or remount it — toggle visibility and size with CSS only, so clock continuity and audio never break.
2. **One master clock.** A single `MediaClockDriver` (`performance.now()` drift-corrected 60fps extrapolation, synchronous optimistic seek anchoring). No second timer may drive cues, the script, the playhead or the stage.
3. **Two tiers, zero per-frame React churn.** Tier 1 mutates Three.js objects, camera matrices and the playhead through refs inside `useFrame` / `requestAnimationFrame` — never `setState(currentTime)` per frame, never a per-frame allocation. Tier 2 publishes a throttled snapshot (`~95ms`) and fires immediately on cue enter/exit, shot cuts, play/pause and manual seek or step.
4. **Zero idle GPU burn.** `frameloop="demand"` while paused; invalidate only on orbit drag, pointer interaction, scrub or frame step, resize, or a camera-mode change.
5. **Pre-compiled, pre-sorted data.** Parse and cross-link the script, cues and score **once**, at build time. Pre-sort cues by `startTime`, index Sub-States by deterministic ID, and reuse scratch vectors and quaternions in 60fps evaluators.
6. **Stateless evaluation.** `computeStageFrame(t, score)` is a pure function of time and score; scrubbing forward, backward or re-evaluating must produce the same frame.

## 4. Verification (all must exit `0`)

```bash
npm run compile     # dataset + design tokens; fails on an unbound cue
npm run typecheck   # tsc --noEmit  (npm run typecheck:build runs tsc -b)
npm run lint        # oxlint src scripts tests
npm test            # vitest run
npm run build       # compile + typecheck + vite build
```

## 5. Definition of done & doc sync map

Update every affected document and suite before concluding a task.

| Category of change | Documents to update | Suites to run |
| :-- | :-- | :-- |
| Core parsing, stage maths, cue semantics | `docs/ARCHITECTURE.md` §5, `docs/SPEC.md` when a cited fact changes | `core-purity`, `stage-determinism`, `score-semantics`, `cue-binding`, `active-cues`, `crosslink` |
| Dataset, compile pipeline, source assets | `docs/ARCHITECTURE.md` §6, `docs/SPEC.md` §2–§3 | `dataset-freshness`, `cue-binding` |
| Clock, drivers, frame loops | `docs/ARCHITECTURE.md` §3–§4 | `single-clock`, `zero-churn`, `media-drivers`, `youtube-clock-math` |
| Stage rendering, looks, picking, monitor | `docs/ARCHITECTURE.md` §5, `docs/UI_PHILOSOPHY.md` §5 | `zero-churn`, `stage-look`, `stage-cam-monitor`, `theming-no-dom`, `palette-bridge` |
| HUD layout, windows, chrome, hotkeys | `docs/UI_PHILOSOPHY.md`, `README.md` for the shortcut table | `hud-layout`, `hud-resize`, `hud-window-controls`, `keyboard-shortcuts`, `transport-strip`, `app-header` |
| Design tokens, palette, motion | `docs/UI_PHILOSOPHY.md` §8–§9, `docs/ARCHITECTURE.md` §7 | `design-purity`, `design-tokens`, `scale-adoption`, `motion-policy`, `contrast`, `reduced-motion` |
| A new domain term | `docs/GLOSSARY.md` | — |

## 6. Phase gates for new work

- Do not start the next phase until every automated test, static check and behavioural/performance gate of the current one passes.
- Record what shipped and what was measured in [`docs/BUILD_HISTORY.md`](docs/BUILD_HISTORY.md). Keep plans and gate wording out of it.
- Re-run the read-only sibling check (`git status --porcelain` in `stageplay`, `Screenplay-Sync`, `ScriptFlow`) at every tick; it must report zero modifications.
- Conclude with a plain-English summary: what changed, and how to verify it in the UI.
