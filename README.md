# Frequency Over Force — Playback Observatory

**Frequency Over Force** is a 68.5-second short film. This app lets you take it apart.

You watch the film, read the script it was made from, and explore a 3D model of the lecture
hall where it was staged — three views of the same moment, all driven by one clock. Pause
anywhere and the film turns into an inspection tool: click an actor, a cue or a line of
dialogue, and every other layer jumps to it.

It is built for this one film ([YouTube `9yeuOPMfxPY`](https://www.youtube.com/watch?v=9yeuOPMfxPY)),
not as a general player or editor. The paused state is the point.

## What you can do

- **Watch three views at once.** The film, the script with its cue timeline, and the 3D stage
  stay in sync — play, pause or scrub once and everything follows.
- **Pause and inspect.** Click a figure on the stage, a cue on the timeline or a line in the
  script, and the other layers highlight and jump to the same moment.
- **Move frame by frame.** `[` and `]` step a single frame, the arrow keys seek a second, and
  scrubbing is instant.
- **Loop one moment.** Replay a single cue inside its own time window.
- **Change the camera.** **Scripted Observer** glides along a scripted path through the hall,
  **Free Orbit** lets you drag around it, and **Stage Cam POV** puts you inside the stage camera
  the film's shots are framed with. Cuts are instant, and `R` resets the view.
- **See through the stage camera.** A monitor window shows that camera's own view beside
  whatever you are looking at.
- **Switch the look.** A blueprint diorama or a painted lecture hall, chosen separately for the
  stage and for the figures. The app opens with a textured stage and blueprint figures. No
  image files are shipped — every surface is generated.
- **Arrange the workspace.** Every panel is a window you can drag, resize and fade. Two layouts:
  **Film & Diorama** (film, play panel and camera monitor over the stage) and **Details** (film,
  script, inspector and timeline).
- **Leave a frame open.** While paused and untouched the app renders nothing at all, so studying
  a moment costs no battery.

Under the hood the film is broken into 16 camera shots, 108 timed cues and 12 stage entities,
all cross-linked once at build time — which is why clicking anything feels immediate.

## Getting started

You need Node 20.19+ or 22.12+, and a desktop browser with a mouse or trackpad — there is no
phone or tablet layout.

```bash
npm install
npm run dev      # http://localhost:5173
```

The film is a YouTube embed, so the first load needs a network connection. To explore the app
without it — offline, or on a machine that cannot reach YouTube — add `?clock=procedural` to
the URL and the app runs on its own clock.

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

Single-key shortcuts are ignored while you are typing in a text field, and when Ctrl, Alt or
Meta is held. The `?` button in the header opens the in-app guide
([`docs/HELP.md`](docs/HELP.md)); the gear opens Settings.

## Handy URL options

| URL | What it does |
| :-- | :-- |
| `?clock=procedural` | Runs on the built-in clock with no YouTube embed — for offline and headless use. |
| `?playerError=153` | Previews the player-error state for any YouTube error code, without a real failure. |

## Checking the project

```bash
npm run compile    # rebuild the dataset and design tokens from data/source
npm run typecheck  # tsc --noEmit  (npm run typecheck:build runs tsc -b)
npm run lint       # oxlint
npm test           # vitest run
npm run build      # compile + typecheck + production build
```

## Documentation

| Document | Purpose |
| :-- | :-- |
| [`docs/HELP.md`](docs/HELP.md) | The user-facing how-to the header's `?` button opens in a modal; bundled into the app. |
| [`docs/SPEC.md`](docs/SPEC.md) | Problem space, sibling-repo reference map, cue-binding algorithm, verified data reality and open semantics. |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Layering, directory map, master clock, two-tier frame engine, pure core, dataset pipeline, and the audits that hold each invariant. |
| [`docs/UI_PHILOSOPHY.md`](docs/UI_PHILOSOPHY.md) | Layout, window chrome, stage pointer contract, camera views, play panel, motion language, colour and contrast policy. |
| [`docs/GLOSSARY.md`](docs/GLOSSARY.md) | Vocabulary: Auteur Script `v0.4.0`, StageFlow score, SceneFlow cues, runtime and interface terms. |
| [`docs/BUILD_HISTORY.md`](docs/BUILD_HISTORY.md) | Condensed record of the 13 completed phases: what shipped and what was measured. |
| [`AGENTS.md`](AGENTS.md) | Engineering contract: scope, where code belongs, invariants, verification, doc sync map. |
| [`CHANGELOG.md`](CHANGELOG.md) | Release notes, starting with `v0.1.0`. |
| [`docs/release_notes/`](docs/release_notes) | Per-release notes, published with each GitHub release. |

## Deploying

The production build is fully static: `npm run build` emits `dist/` containing one HTML file,
one stylesheet and one JavaScript chunk — no server runtime and no image assets. Any static
host can serve it.

Vercel detects Vite and builds with `vite build` into `dist`, which works as-is: the compiled
dataset (`src/generated/fofDataset.json`) and the generated design tokens
(`src/design/tokens.generated.css`) are committed. To run the full compile + typecheck gate on
every deploy instead, set the build command to `npm run build`.

The observatory needs a real origin for the YouTube IFrame Player API — the driver passes
`window.location.origin` to the player — so `http://localhost:5173` and an `https://`
deployment both work, while opening `dist/index.html` straight from `file://` does not.

## Known limitations

- **The film is a YouTube embed.** During development the embed mounted and reported ready but
  the video never started in the in-app browser — check it in a normal desktop browser. If the
  player stalls without reporting an error, the interface keeps showing `paused` and says
  nothing.
- **Desktop only.** Phones and tablets get a notice with a link to the page you are on, not a
  layout.
- **One theme.** The palette is a single light theme; the `warm` and `dark` diorama variants
  exist in `src/stage/dioramaTheme.ts` but are never used, and there is no switcher.
- **The stage is deliberately trimmed.** No labels on entities, no motion trails, no
  depth-of-field blur and no saved camera presets; every entity is always visible.
- **Cue offsets are not applied yet.** The source data ships per-type lead/lag settings that
  nothing uses; the timeline shows raw cue times (`docs/SPEC.md` §5.3 item 4).
- **The film runs 68.5s, YouTube reports 69s.** Seeks clamp to `68.5s` and playback stops at the
  end of the score.

## Implementation notes

- Structural hairlines (`--border-main`, `--border-subtle`, `--tok-rail`) sit below the 3:1
  non-text contrast bar on purpose: they divide surfaces and never identify a control, a state
  or a badge. Only identifying borders are held to 3:1, by `tests/contrast.test.ts`.
- `.auteur-source-match` is declared in `src/index.css` but no element carries it; an inactive
  source match paints a dotted underline with `--source-match-border` instead.

## License and credits

Released under the [MIT licence](LICENSE). This app builds on three earlier projects by the same
author — StageFlow, SceneFlow and ScriptFlow. What was taken from each, their copyright notices
and the full permission text are in [`NOTICE.md`](NOTICE.md); the complete reference map is in
[`docs/SPEC.md`](docs/SPEC.md) §2.

Built with **MiniMax M4** (MiniMax Code).