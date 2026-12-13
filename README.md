# Frequency Over Force — Interactive 3D Playback Observatory

A single-film, interactive 3D playback observatory for ***Frequency Over Force***
(YouTube `9yeuOPMfxPY`, `68.5s`). Three perspectives run in lockstep on **one** clock:

- **The film** — a persistent YouTube DOM viewport that is never unmounted.
- **The script & cues** — the Auteur Script `v0.4.0` reader plus a multi-track cue timeline.
- **The 3D stage** — a stateless lecture-hall diorama with scripted, free-orbit and Stage Cam POV cameras.

Pausing is the point: the paused state becomes an inspection playground where the 3D stage,
the cue timeline and the script all cross-link.

---

## Running it

```bash
npm install
npm run dev        # http://localhost:5173
npm run compile    # rebuild src/generated/fofDataset.json from data/source
npm run typecheck  # tsc --noEmit  (npm run typecheck:build runs tsc -b)
npm run lint       # oxlint
npm test           # vitest run
npm run build      # compile + typecheck + vite build
```

Append `?clock=procedural` to the URL to run on the procedural clock (offline / headless
verification). The YouTube embed mounts only when the YouTube clock is used.

Append `?playerError=<code>` (for example `?playerError=153`) to preview the HUD's player-error
state without a live player failure: the film window shows the code and its explanation over the
picture and the header carries a `player error <code>` chip. Both can be dismissed, and the
YouTube host underneath is never unmounted.

## What you get

- **The diorama is the app.** The 3D stage fills the viewport under a 48px header; every other
  surface is a draggable HUD window floating above it. Moving a window never resizes or
  re-renders the canvas.
- **Two views.** **Film & Diorama** (the default) pairs the film, a compact play panel and the
  stage-camera monitor with the diorama. **Details** shows the full arrangement: film, script,
  inspector and timeline.
- **Pause-time inspection.** Click an entity, a cue or a Sub-State and the other layers
  cross-link to it; loop a cue inside its window; frame-step with `[` / `]`; scrub with `0ms`
  latency. The cue-free tail (`57.98s`–`68.5s`) has its own designed empty state.
- **Three cameras, instant cuts.** Scripted Observer, Free Orbit and Stage Cam POV, plus
  `Reset view` — and the app opens in exactly the state Reset produces.
- **Two 3D looks.** A blueprint diorama and a procedurally painted lecture hall, chosen
  independently for the stage and for the figures — the stage opens Textured, the figures
  Blueprint. No image files are shipped.
- **One clock, two tiers.** A single `MediaClockDriver` feeds a 60fps imperative path and a
  ~10Hz React path, and the canvas drops to `frameloop="demand"` while paused — idle paused GPU
  work is zero.
- **Windows, help and options in the bar.** The right of the bar carries three separated groups:
  toggles for the reference film and the stage-camera monitor, the tinted `?` that opens
  [`docs/HELP.md`](docs/HELP.md) in a modal (bundled at build time), and the filled gear that
  opens Settings.

The full layout, pointer, camera, motion and colour rules are in
[`docs/UI_PHILOSOPHY.md`](docs/UI_PHILOSOPHY.md).

## Keyboard shortcuts

| Key | Action |
| :-- | :-- |
| `Space` | Play / pause (restarts from `0.0s` at the end) |
| `[` / `]` | Frame step ∓1/30s (pauses playback) |
| `←` / `→` | Seek ∓1s (`Shift` for ∓5s) |
| `R` | Reset view (Free Orbit at the fixed front view) |
| `1` / `2` / `3` | Scripted Observer / Free Orbit / Stage Cam POV |
| `C` | Show / hide the stage camera monitor (Film & Diorama) |
| `V` | Show / hide the floating reference film |
| `H` | Show / hide the HUD panels |
| `Esc` | Clear the 3D selection (closes an open menu first) |

All single-key shortcuts are ignored while typing in an `<input>`, `<textarea>`,
`<select>` or contenteditable node, and when Ctrl/Alt/Meta is held.

## Documentation

| Document | Purpose |
| :-- | :-- |
| [`AGENTS.md`](AGENTS.md) | Engineering contract: scope, where code belongs, invariants, verification, doc sync map. |
| [`docs/SPEC.md`](docs/SPEC.md) | Problem space, sibling-repo reference map, cue-binding algorithm, verified data reality and open semantics. |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Layering, directory map, master clock, two-tier frame engine, pure core, dataset pipeline, and the audits that hold each invariant. |
| [`docs/UI_PHILOSOPHY.md`](docs/UI_PHILOSOPHY.md) | Layout, window chrome, stage pointer contract, camera views, play panel, motion language, colour and contrast policy. |
| [`docs/GLOSSARY.md`](docs/GLOSSARY.md) | Vocabulary: Auteur Script `v0.4.0`, StageFlow score, SceneFlow cues, runtime and interface terms. |
| [`docs/HELP.md`](docs/HELP.md) | The user-facing how-to the header's `?` button opens in a modal; bundled into the app. |
| [`docs/BUILD_HISTORY.md`](docs/BUILD_HISTORY.md) | Condensed record of the 13 completed phases: what shipped and what was measured. |

## Relationship to the sibling repositories

The three reference repos were inspected **read-only** (`git status` clean in all three).

| Repo | What was taken | What was skipped |
| :-- | :-- | :-- |
| **StageFlow** (`stageplay`) | `src/core` 18-module closure (score parser, frame engine, entity/camera/DoF evaluators, `schema/scoreSchemaTypes`) ported verbatim; `src/stage` components adapted and trimmed | YAML editor, IndexedDB persistence, exporters, score catalog/history, GLB skins, labels/LOD, minimap, camera presets, DoF bokeh, rig mount/tether |
| **SceneFlow** (`Screenplay-Sync`) | cue semantics (inclusive windows, per-type lead/lag settings) re-implemented in `src/core/cues` | raw cue/script modals, cue editor, alignment tooling, legacy `[[STAGING]]` parser |
| **ScriptFlow** (`ScriptFlow`) | `types.ts` + `parser.ts` ported verbatim | undo/redo, serializer/patch engine, linter, AI services, script library |

## Known limitations

- **YouTube playback is unverified in the in-app browser.** The embed mounts, reports ready and
  persists across every layout and camera-mode change, but the video does not start there — even
  with a direct click inside the iframe. Re-check in a normal desktop browser.
- **Silent stalls are not surfaced.** Only real player error events reach the HUD. If the player
  accepts a play command, buffers and then drops back to unstarted without an error code (what the
  in-app browser does), the HUD still reads `paused` and shows nothing.
- The stage layer is deliberately trimmed: no entity labels, trails, DoF bokeh, camera presets or
  rig mount/tether. All entities are always visible.
- **One theme only.** The palette is a single refreshed light theme; the `warm` and `dark`
  diorama branches exist in `src/stage/dioramaTheme.ts` but are never selected, and there is no
  theme switcher.
- **Structural hairlines sit below the 3:1 non-text bar on purpose.** `--border-main`,
  `--border-subtle` and `--tok-rail` divide surfaces and never identify a control, a state or a
  badge; only the identifying borders are held to 3:1 by `tests/contrast.test.ts`.
- **The inactive source-match highlight is a dotted underline, not a box.** `.auteur-source-match`
  is declared in `src/index.css` but no element carries it; an inactive match paints
  `text-decoration` with `--source-match-border` instead.
- Desktop only: there is no mobile or tablet layout, only a notice with a placeholder link.
- The SceneFlow lead/lag decision (`docs/SPEC.md` §5.3 item 4) is still open: the dataset stores raw
  `startTime`/`endTime` **plus** the verbatim `settings` block, and nothing applies offsets yet.
- The film is `68.5s` while YouTube reports a `69s` container; seeks clamp to `68.5` and playback
  pauses at the score ceiling.
