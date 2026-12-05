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

## Layout: the diorama is the app

The 3D stage fills the whole viewport under a 48px header. Everything else is a HUD layer of
draggable windows floating above it — the WebGL canvas is never resized or re-rendered when a
panel moves. The view row (camera view switch and `Reset view`) docks above the top-left corner of
whichever play panel is on screen.

- **Auteur Script** — the compact now-line (only the Macro-States firing right now); `Full script`
  expands the whole reader in place.
- **Inspector** — active cues, stage-camera optics and the selected entity.
- **Timeline** — transport, shot bands and the five cue tracks.

In Details the default arrangement puts the **reference film top-left**, the script beside it, the
inspector top-right and the **timeline centred along the bottom edge**. Every window stays draggable and
resizable **from all four corners**; `Reset HUD` in the settings menu restores positions, panel
choice and window opacity together.

In **Film & Diorama** the Timeline window is hidden, so that view carries its own small transport
docked bottom-centre over the diorama: **Play / Pause**, **Replay** (back to `0.0s`, then play),
**speed** (a popover with `0.5× / 1× / 1.5×`), **Mute** and the timecode over one scrub track,
plus a control that collapses the panel to that scrub track alone. Frame stepping stays in the
Details view's Timeline header and on the `[` / `]` keys. The film window has its own default in
this view — **bottom-left, a quarter of the stage wide** — and its own rectangle, so moving it here
never disturbs the Details arrangement.

The panel's width is the same at every speed — the speed trigger holds a fixed minimum width, so
the label changing from `1×` to `0.5×` moves nothing. The scrub track carries a playhead dot that
follows the clock, and collapsing the panel leaves one slim line: the track still takes a click
anywhere along it to seek, with the dot and a small expand control beside it. The view row sits
above the panel's top-left corner and leaves with the controls when the panel collapses.

### Stage

The diorama is the app's only direct-manipulation surface, and it answers the pointer only where
the choreography does: the entities the blocking or a shot uses (Mark, Robert, the metronome) plus
the stage camera. Everything else is set dressing — the riser, the chalkboard, the desk, the lamp,
the floor marks — and carries no pointer handlers, so the pointer passes through it to whatever
stands behind, and a click on it clears the selection like a click on the empty stage. The script
and the Inspector still cross-link to every entity, pickable or not.

- **Hover** — a pickable entity or the stage camera shows its name in a tooltip, takes the pointer
  cursor and gets a light marker: a ring on the ground under figures and floor marks, an outline on
  the top face of props (the camera body glows instead). The marker is a core stroke with a
  contrasting edge, so it reads on light and dark surfaces alike. Wherever the view can be orbited
  the cursor reads `grab`, and `grabbing` while a drag is in progress.
- **Click** — selects the nearest pickable object under the pointer, which keeps the amber marker;
  the Inspector, the script and the timeline cross-link to it. A drag that happens to start and end
  on the same object orbits the view without selecting it.
- **Double-click** — frames the object in Free Orbit, the same as `Focus in 3D` in the Inspector.
- **Click the empty stage** (or press `Esc`) — clears the selection.
- **Orbit / zoom / pan** — drag, wheel and right-drag in Free Orbit, and in Scripted view while
  paused. The scripted camera stays locked during playback, and Stage POV is the stage camera's
  own view.
- **View row** — one compact horizontal line docked above the top-left corner of the play panel:
  **Reset** (`R`), then the camera view switch — **Scripted** (`1`), **Orbit** (`2`) and **Stage**
  (`3`) — as single words at the smallest type step, each showing its key. Reset always switches to
  **Free Orbit** and cuts the camera to one fixed front view of the stage (centred on the stage's
  centre line, from the house side, the whole hall in frame), whatever the playhead is doing and
  whatever view was active — so the view you asked for survives playback and scrubbing. **The app
  opens in exactly that state**, so a refresh shows what Reset shows.
  The row belongs to the play panel it sits on: in Film & Diorama it rides above the transport and
  disappears when that panel collapses to the scrubber; in Details it rides above the Timeline
  window, moving, resizing and hiding with it. The `R` and `1`–`3` keys work in both views regardless.

Only the camera **body** is clickable. The frustum rays and the translucent focus plane are
illustrations, and a click passes through them to whatever stands behind.

### Windows

Every window has the same title bar: its icon and name, whatever actions belong to that window
alone (the script's `Full script`), then the shared **opacity slider**, a **Reset** button and a
**close** button. A window has no settings menu any more: the slider is one continuous range from
40 to 100 %, and its value is shared, so moving it in any window moves every window at once.
Opacity fades whole windows, text included, so the diorama reads through them, and the choice is
remembered across reloads. **Reset** puts that window alone back at its default position and size.
Closing hides the window without unmounting it — it comes back from the header settings, from
`Show all`, or with `V` for the film.

Every window resizes from **all four corners**: the corner you drag follows the pointer and the
opposite corner stays anchored, and growth stops at the stage edge that anchored side is pinned
to. The film window holds its picture at 16:9, so a corner drag is read from its horizontal
travel; the Timeline stretches its lanes to the height it is given; and the script window resizes
in `Full script` too, keeping the size you gave it until the window is reset.

### Header

The 48px bar has three zones: the title on the left, the **active shot** as its own detached
readout in the middle (`SHOT 02/16 · OTS · Mark — Spikes`, where the framing type is lifted from
the shot's own label), and the controls on the right. The only control is one **Settings** button:
the camera view switch is not in the bar — it belongs to the view row above the play panel. A
player error chip appears beside the title only while there is an error.

The **Settings** popover is the single place for everything that is not a camera view:

- **HUD** — show or hide the whole HUD (`H`) and choose which panels are displayed (the film is
  `V`). Panel choice is remembered across reloads; window opacity is not here, it lives on each
  window's own header slider. Hiding a panel only stops it painting and taking input — it stays
  mounted, so the YouTube host is never torn down.
- **3D look** — **Stage**: the **Blueprint** diorama (flat mannequins over the metric floor grid)
  or the **Textured** look, a procedurally painted lecture hall (walnut panelling, three
  chalkboards, desk, banker's lamp, metronome, a stage with an oak nosing, backless benches, a
  panelled door and a suspended light) built from the score's own dimensions. **Figures**: the
  same choice for the two characters, independently of the stage — **Blueprint** mannequins, or
  **Textured** figures painted in code like the set (Mark in a navy shirt with rolled sleeves and
  grey trousers, Robert in a maroon sweater with glasses). Floor marks stay blueprint in every
  combination, both choices are remembered across reloads, and blocking, cameras and the clock are
  untouched. Both looks sit on the diorama's own backdrop: a slightly dimmed tone with a dot grid,
  painted by the page behind the transparent canvas, so the HUD windows read as cards on a canvas.
  The blueprint floor is a soft pool that dissolves into it. No image files are shipped: every
  surface is painted at runtime from fixed seeds.
- **Motion** — **System** (follow the OS `prefers-reduced-motion` setting), **Full** or
  **Reduced**. `Reduced` makes every transition and animation instant and drops the popover and
  tooltip enter animations; the choice is remembered across reloads.
- **Footer** — the clock status (`youtube · playing`, active cue and Sub-State counts) and
  `Reset HUD`.

While a popover has focus its controls own only the keys they use: Space and Enter activate the
focused control instead of reaching the global play shortcut, Escape closes it and tabbing out
closes it. Every other shortcut (arrows, `1` `2` `3`, `H`, `V`, `[` `]`) keeps working, and closing a
menu with the pointer hands the whole keyboard back; a keyboard user keeps focus on the button.

The reference film window carries no transport of its own: its header holds only the shared
settings and hide controls, because the camera views and replay live with the play panel. Every
panel shares the same 32px header.
- **Reference film** — always floating; drag by its title bar, resize from any of its four corners
  (16:9 locked, the opposite corner stays put). The YouTube iframe is never unmounted.

While playing, the three text panels fade out after ~2.6s without pointer or key activity and
return on any input or on pause; the film window stays visible so you can keep comparing. Panel
positions and sizes persist in `localStorage`; `Reset HUD` restores the default arrangement.
The app is desktop-only: on a narrow or touch viewport it renders a notice with a copyable link
instead of mounting the stage.

## Keyboard shortcuts

| Key | Action |
| :-- | :-- |
| `Space` | Play / pause (restarts from `0.0s` at the end) |
| `[` / `]` | Frame step ∓1/30s (pauses playback) |
| `←` / `→` | Seek ∓1s (`Shift` for ∓5s) |
| `R` | Reset view (Free Orbit at the fixed front view) |
| `1` / `2` / `3` | Scripted Observer / Free Orbit / Stage Cam POV |
| `V` | Show / hide the floating reference film |
| `H` | Show / hide the HUD panels |
| `Esc` | Clear the 3D selection (closes an open menu first) |

All single-key shortcuts are ignored while typing in an `<input>`, `<textarea>`,
`<select>` or contenteditable node, and when Ctrl/Alt/Meta is held.

## Architecture

```
src/
  core/                 pure, zero React/DOM/browser imports (unit-tested)
    stage/              StageFlow core: score parser + computeStageFrame(t, score)
    script/             ScriptFlow v0.4.0 parser (Macro-Block / Macro-State / Sub-State)
    dataset/            compiled cross-linked dataset + cue binding
    cues/               active-cue resolution + Sub-State segmentation
    crosslink/          entity <-> cue <-> Sub-State <-> shot lookups + telemetry
  media/                MediaClockDriver: YouTube + procedural drivers, pure clock math
  hooks/                useMediaClock, useStageFrameLoop, usePlayheadLoop, useKeyboardShortcuts
  design/               pure design layer: palette, scales and motion tokens; emits
                        src/design/tokens.generated.css (no React, three or browser globals)
  stage/                React Three Fiber diorama (trimmed port)
  ui/                   HUD panels (script now-line + reader, inspector, timeline, film window),
                        draggable panel primitive, layout store, desktop gate, token classes
  generated/            fofDataset.json — emitted by `npm run compile`
data/source/            the three vendored source assets
```

### One clock, two tiers

- `MediaClockDriver` is the only time source. `useMediaClock` creates the driver **once**;
  UI state (camera mode, panel layout, selection) never recreates it, so the YouTube iframe
  is never remounted and audio/clock continuity survives every transition.
- **Tier 1 (60fps, imperative):** `useStageFrameLoop` mutates `frameRef` inside the R3F
  `useFrame` tick; the stage rigs and the timeline playhead mutate Three.js objects and DOM
  transforms directly. No React state is touched per frame and the hot path allocates nothing
  (enforced by `tests/zero-churn.test.ts`).
- **Tier 2 (~10Hz, React):** a throttled snapshot (`95ms`) drives the HUD, active cues,
  active Sub-States and the script reader, firing immediately on shot cuts, entity-cue
  boundaries, pause and manual seeks.
- `frameloop` is `always` while playing and `demand` while paused; idle paused GPU work is
  zero (verified: `0` WebGL draw calls over 1.2s).

### Data pipeline

`data/source/` holds the three vendored assets (ScriptFlow script library, SceneFlow cue
file, StageFlow YAML score). `npm run compile` parses and cross-links them into one
pre-sorted dataset and **fails the build** if any of the 108 cues cannot bind. The compiled
dataset embeds the normalized score, so no YAML is parsed at runtime.

Binding algorithm (`SPEC.md` §3.2): split cues by the legacy `PART II` offset (`6052`), then
walk each part with a monotonic cursor and take the first occurrence of `selectedText` — this
resolves the 12 cues whose text repeats because Part I and Part II reuse identical camera
language. All 108 cues bind with zero fallbacks and zero cross-boundary spans.

## Relationship to the sibling repositories

The three reference repos were inspected **read-only** (`git status` clean in all three).

| Repo | What was taken | What was skipped |
| :-- | :-- | :-- |
| **StageFlow** (`stageplay`) | `src/core` 18-module closure (score parser, frame engine, entity/camera/DoF evaluators, `schema/scoreSchemaTypes`) ported verbatim; `src/stage` components adapted and trimmed | YAML editor, IndexedDB persistence, exporters, score catalog/history, GLB skins, labels/LOD, minimap, camera presets, DoF bokeh, rig mount/tether |
| **SceneFlow** (`Screenplay-Sync`) | cue semantics (inclusive windows, per-type lead/lag settings) re-implemented in `src/core/cues` | raw cue/script modals, cue editor, alignment tooling, legacy `[[STAGING]]` parser |
| **ScriptFlow** (`ScriptFlow`) | `types.ts` + `parser.ts` ported verbatim | undo/redo, serializer/patch engine, linter, AI services, script library |

## Phase gates

All seven phases in [`BUILD_PHASES.md`](BUILD_PHASES.md) are complete and ticked with measured
results: `tsc` 0 errors, `oxlint` 0 errors, `vitest` all green, `vite build` clean.

## Known limitations

- **YouTube playback is unverified in the in-app browser.** The embed mounts, reports ready and
  persists across every layout and camera-mode change, but the video does not start there — even
  with a direct click inside the iframe. Re-check in a normal desktop browser.
- **Silent stalls are not surfaced.** Only real player error events reach the HUD. If the player
  accepts a play command, buffers and then drops back to unstarted without an error code (what the
  in-app browser does), the HUD still reads `paused` and shows nothing.
- The stage layer is deliberately trimmed: no entity labels, trails, DoF bokeh, camera presets or
  rig mount/tether. All entities are always visible.
- **One theme only.** The palette is a single refreshed light theme (ScriptFlow Warm Stone); the
  `warm` and `dark` diorama branches exist in `src/stage/dioramaTheme.ts` but are never selected,
  and there is no theme switcher.
- **Structural hairlines sit below the 3:1 non-text bar on purpose.** `--border-main`,
  `--border-subtle` and `--tok-rail` divide surfaces and never identify a control, a state or a
  badge; only the identifying borders are held to 3:1 by `tests/contrast.test.ts`.
- **The inactive source-match highlight is a dotted underline, not a box.** `.auteur-source-match`
  is declared in `src/index.css` but no element carries it; an inactive match paints
  `text-decoration` with `--source-match-border` instead.
- **Control heights were left alone by the visual refresh.** The 7C pass retuned colour, type,
  radius and elevation; the 22px mini and 30px pill control heights are unchanged.
- Desktop only: there is no mobile or tablet layout, only a notice with a placeholder link.
- The SceneFlow lead/lag decision (`SPEC.md` §5.3 item 4) is still open: the dataset stores raw
  `startTime`/`endTime` **plus** the verbatim `settings` block, and nothing applies offsets yet.
- The film is `68.5s` while YouTube reports a `69s` container; seeks clamp to `68.5` and playback
  pauses at the score ceiling.
