# How to use the observatory

*Frequency Over Force* is a 68.5-second film you can take apart. The film, the script and the
3D stage all run on one clock, so pausing turns the whole thing into an inspection playground.

## Start here

1. Press `Space` to play, then pause anywhere that looks interesting.
2. Drag on the stage to orbit, scroll to zoom, right-drag to pan.
3. Click a figure, the metronome or the stage camera on the stage.
4. Read what changed in the Inspector, the script and the timeline.

## The two views

- **Film & Diorama** — the stage, the reference film, the play panel and the stage-camera monitor.
- **Details** — the full arrangement: film, script, Inspector and timeline.

Switch with the pill in the middle of the top bar. The film window keeps its own place in each
view, so moving it in one view leaves the other alone.

## Pausing is the point

- **Click an entity on the stage** — Mark, Robert, the metronome or the stage camera. The
  Inspector, the script and the timeline all cross-link to what that entity is doing.
- **Double-click an entity** to frame it in Free Orbit, the same as `Focus in 3D` in the Inspector.
- **Click a cue or a Sub-State** in the timeline or the script to jump there.
- **Loop a cue** from the Inspector to replay just that moment.
- **Click the empty stage**, or press `Esc`, to clear the selection.

## Cameras

- **Reset** (`R`) — Free Orbit, cut to the fixed front view of the hall.
- **Scripted** (`1`) — the camera the score choreographed.
- **Orbit** (`2`) — free orbit, zoom and pan.
- **Stage** (`3`) — look through the stage camera the film used.

The view row sits above the play panel in Film & Diorama, and above the Timeline window in
Details.

## Windows

Every window drags by its title bar and resizes from any corner.

- **Opacity** — one slider per window, shared by all of them.
- **Reset** — puts that window alone back where it started.
- **Hide** — hides the window; bring it back from the top bar or from Settings.

## The top bar

The right-hand side of the bar is three groups, each divided by a vertical line:

- **Windows** — the film and the stage-camera buttons show or hide those two windows. `V` and `C`
  do the same. A button is pressed while its window is on screen, and it says why in its tooltip
  when it cannot act (the stage camera only exists in Film & Diorama).
- **Help** — the tinted round `?` button opens this document.
- **Settings** — the dark gear opens the settings popover.

## Settings

The gear in the top-right corner:

- **HUD** — show or hide the whole HUD, and choose which windows are on screen.
- **3D look** — Blueprint or Textured, for the stage and the figures separately. The stage starts
  Textured and the figures Blueprint.
- **Motion** — System, Full or Reduced.
- **Reset HUD** — restores positions, window choice and opacity together.

## Keyboard shortcuts

- `Space` — play or pause (restarts from the start at the end)
- `[` and `]` — step one frame back or forward
- `←` and `→` — seek one second (`Shift` for five)
- `R` — reset view
- `1` `2` `3` — Scripted, Orbit or Stage camera
- `C` — show or hide the stage-camera monitor
- `V` — show or hide the film window
- `H` — show or hide the HUD
- `Esc` — clear the selection

Single-key shortcuts are ignored while you are typing in a text field.

## Good to know

- While the film plays, the text windows fade out after a couple of seconds without input, and
  come back when you pause or move the pointer.
- Hiding the film window only stops it painting: playback and sound carry on.
- This help is a Markdown file (`docs/HELP.md`), so it can be edited without touching the app.
