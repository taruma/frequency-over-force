# Changelog

All notable changes to **Frequency Over Force** are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

The per-phase engineering record — what shipped and what was measured — lives in
[`docs/BUILD_HISTORY.md`](docs/BUILD_HISTORY.md).

## [0.1.0] — 2026-12-31

First public release. The observatory is complete for the single film it was built
for: *Frequency Over Force* (YouTube `9yeuOPMfxPY`, `68.5s`).

### Added

- **One clock, two tiers.** A single `MediaClockDriver` (YouTube or procedural) feeds
  a 60fps imperative path and a ~10Hz React snapshot path; the canvas drops to
  `frameloop="demand"` while paused, so idle paused GPU work is zero.
- **Persistent YouTube viewport.** The iframe is mounted once and never remounted —
  layout, camera-mode and visibility changes are CSS only, so clock and audio survive.
- **3D lecture-hall diorama.** Stateless `computeStageFrame(t, score)` evaluation,
  three cameras (Scripted Observer, Free Orbit, Stage Cam POV) with instant cuts, two
  independent looks (blueprint / procedurally textured) and no image assets.
- **Script and cues.** Auteur Script `v0.4.0` reader, a five-track cue timeline with
  16 shot bands, an active-cue inspector with cue looping, and bidirectional
  cross-links between stage, timeline and script.
- **Pause-time inspection.** Click an entity, cue or Sub-State to cross-link the other
  layers; `[` / `]` frame stepping; `0ms` optimistic scrubbing.
- **HUD.** Draggable, resizable, opacity-controlled windows over a full-viewport stage,
  a stage-camera monitor window, a bundled help modal, settings, keyboard shortcuts, a
  desktop-only gate and a designed empty state for the cue-free tail.
- **Build-time dataset.** `npm run compile` parses and cross-links the vendored script,
  cues and score once and fails the build on an unbound cue.

### Verification

`npm run compile`, `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`
all exit `0` on Node `25.8.1` / npm `11.16.0`: 42 test files, **335 tests**, and a
production bundle of `1,672 kB` JS (`458 kB` gzipped) plus `44 kB` CSS (`9 kB`
gzipped).

### Known limitations

- YouTube playback has not been verified in a real desktop browser: the embed mounts,
  reports ready and persists, but the video did not start in the in-app browser used
  during development. Silent stalls are not surfaced in the HUD.
- Desktop only — narrow and touch viewports get a notice, not a layout.
- One theme only; no entity labels, trails, DoF bokeh or camera presets.
- The SceneFlow lead/lag decision (`docs/SPEC.md` §5.3 item 4) is still open.
- The film is `68.5s` while YouTube reports a `69s` container; seeks clamp to `68.5`.

[0.1.0]: https://github.com/taruma/frequency-over-force/releases/tag/v0.1.0