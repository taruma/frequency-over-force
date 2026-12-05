# GLOSSARY.md — Vocabulary

The terms this codebase and its docs use, grouped by origin. Read this before interpreting a request that mentions script, stage or cue vocabulary. For the full Auteur Script contract, ScriptFlow's `docs/GLOSSARY.md` and `docs/GRAMMAR_CONTRACT.md` remain authoritative (read-only reference).

---

## 1. Auteur Script `v0.4.0` (from ScriptFlow)

| Term | Meaning here |
| :-- | :-- |
| **Part** | Part I or Part II of the film script, merged into one timeline as `P1` then `P2`. The source file stores them in reverse array order, so sort by part, never by index. |
| **Macro-Block** | A top-level staging block: `[INTENT]`, `[LOGIC]`, `[AESTHETIC]`, `[OPENING]`, `[CONTINUITY PROTOCOL]`. IDs look like `P1.B1`. Part 2 has no `[AESTHETIC]` or `[OPENING]`. |
| **Macro-State** | A numbered state `S_n` inside `[EXECUTION]`. IDs look like `P1.S3`. |
| **Sub-State** | A `->`-chained step inside a Macro-State. IDs look like `P1.S3.2`; each carries a kind, an optional tag, its raw text and character offsets. `123` of them exist. |
| **`[CAM nn]`** | A camera setup written in the script. These are **script camera descriptions**, not the score's coverage cuts. |
| **Inline tokens** | `[BLOCK]`, `[ACT]`, `Speaker says (delivery) {line}`, `<foley>`, `(score)`, `【text】`, `[STATE OUT]`. |
| **Clause kind** | The parsed classification of a Sub-State, used for highlighting and for the token colour language. |

## 2. StageFlow score (from `stageplay`)

| Term | Meaning here |
| :-- | :-- |
| **Score** | The YAML choreography file for the film, parsed and normalized at build time and embedded in the dataset. |
| **Shot** | One of the `16` coverage cuts (`shot-01`…`shot-16`) tiling `0.0s`–`68.5s`. Each declares entities (`highlighted`, `note`) and camera anchors. |
| **Blocking segment** | A timed pose or move for one entity. There are `23` (`12` Mark, `9` Robert, `2` metronome). Segments do not tile the timeline. |
| **Hold cue** | The synthetic `hold:<cueId>` label on a frame where a blocking gap holds the last finished pose. |
| **Observer shots** | The single continuous spline (`0.0s`–`68.5s`, no cuts) that the observer camera follows in Scripted view. |
| **Entity** | One of the `12` score entities: `2` characters, `6` props, `4` floor spike marks. |
| **Sub-anchor** | A named point on an entity, e.g. `mark.chest` or `robert.eyes`. Entity `position` is the **base**, so a sub-anchor resolves to `position.y + height × ratio`. |
| **Target / focus anchor** | What a shot's camera aims at or focuses on: `target: "mark.chest"`, `target: ["lamp", "robert.chest"]`, `focus: "metronome"`. |
| **Stage camera** | The shot's own camera inside the score. **Stage POV** is the view through it. |
| **Observer camera** | The camera the user looks through: Scripted (following the observer spline) or Free Orbit. |
| **Optics / DoF** | Per-shot focal length, focus distance and depth-of-field state, surfaced as entity and camera telemetry. |
| **`computeStageFrame(t, score)`** | The stateless evaluator: the same `t` always produces the same frame. |

## 3. SceneFlow cues (from `Screenplay-Sync`)

| Term | Meaning here |
| :-- | :-- |
| **Cue** | A timed highlight of script text: `id`, `type`, `selectedText`, `startTime` / `endTime`, and legacy `startIndex` / `endIndex`. There are `108`. |
| **Cue type** | `shot`, `action`, `audio`, `dialogue`, `environment` — the source field is named `type`, not `category`. Shown in that order on the timeline. |
| **Active cue** | A cue whose window contains `t`. Windows are **inclusive on both ends**. |
| **Cue-free tail** | `57.98s`–`68.5s`: `shot-16` (fade and title) has no cues. A designed empty state, not an edge case. |
| **Lead/lag settings** | SceneFlow's per-type `before` / `after` offsets. Stored verbatim in the dataset and **not applied**; the observatory inspects raw windows. |
| **Legacy offsets** | Character indices into the older `[[STAGING]]` script text. `PART I` sits at index `141` and `PART II` at `6052`; that split drives cue binding. |
| **Binding** | Mapping a cue's text onto canonical Sub-State IDs plus local offsets. `subStateId` is the primary Sub-State; `subStateIds` lists every one the span overlaps. |

## 4. Observatory runtime

| Term | Meaning here |
| :-- | :-- |
| **Master clock / `MediaClockDriver`** | The single time source every consumer reads. Two implementations: `youtube` and `procedural`. |
| **Procedural clock** | The `performance.now()` driver used for offline and headless verification. Force it with `?clock=procedural`. |
| **Tier 1** | The 60fps imperative path: `frameRef` mutated inside `useFrame`, playhead and rigs writing transforms directly, no React state, no allocation. |
| **Tier 2** | The ~10Hz React path: a throttled `uiSnapshot` (`95ms`) that fires immediately on shot cuts, entity-cue boundaries, pause and manual seeks. |
| **Idle reuse** | Reusing the previous frame while paused with nothing changed, so a demand-mode canvas costs nothing. |
| **`frameloop="demand"`** | The canvas renders only when invalidated; used while paused. `always` while playing. |
| **Dataset (`FofDataset`)** | The compiled, versioned bundle of film, parts, cues, cue settings, shots, entities, normalized score and stats, emitted to `src/generated/fofDataset.json`. |
| **Compile** | `npm run compile`: rebuild the dataset and the design CSS. It **fails the build** if any cue cannot bind. |
| **Cross-link** | A derived reference between an entity, a cue, a Sub-State and a shot. Derived at compile time, never hand-authored. |
| **Loop window** | The bounded `[start, end]` range a cue plays inside when looped. |
| **Telemetry** | The blocking and optical state shown for a selected entity or the stage camera. |

## 5. Interface

| Term | Meaning here |
| :-- | :-- |
| **HUD window / panel** | A floating, draggable, corner-resizable window above the diorama. All share one 32px chrome. |
| **Observatory view** | `film-diorama` (**Film & Diorama**, the default) or `details` (**Details**). Switching only changes which windows are shown. |
| **Camera view mode** | `scripted`, `free` (Free Orbit) or `stage-pov` (Stage POV). Switches are `0ms` cuts. |
| **Reset view** | `R`: Free Orbit at the fixed front view of the stage, whatever the playhead or previous view. The app opens in this state. |
| **View row** | The compact camera row (Reset, Scripted, Orbit, Stage) docked above the play panel. |
| **Play panel / transport strip** | The Film & Diorama transport: play/pause, replay, speed, mute, timecode, one scrub track, and a collapse control. |
| **Stage camera monitor** | The floating window showing the stage camera's own view on a second canvas. Film & Diorama only, toggled with `C`. |
| **Blueprint look** | The flat-mannequin diorama over the metric floor grid. |
| **Textured look** | The procedurally painted lecture hall (and, independently, the costumed figures). No image files are shipped. |
| **Design tokens** | The pure values in `src/design/` (palette, scales, motion) emitted into `tokens.generated.css`. |
| **Palette bridge** | The 2D HUD and the 3D stage reading the same palette, with no DOM read on the stage side. |
| **Structural hairline** | A border that divides surfaces and identifies nothing (`--border-main`, `--border-subtle`, `--tok-rail`); exempt from the 3:1 contrast floor. |
