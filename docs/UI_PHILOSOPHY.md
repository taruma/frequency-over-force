# UI_PHILOSOPHY.md — Layout, Interaction & Visual Language

The product rules behind the HUD: what floats where, what the pointer may touch, how the camera behaves, and the one colour and motion language the 2D and 3D layers share. Mechanics live in [`ARCHITECTURE.md`](ARCHITECTURE.md); the data contract lives in [`SPEC.md`](SPEC.md).

---

## 1. The diorama is the app

The 3D stage fills the whole viewport under a 48px header. Everything else is a HUD layer of draggable windows floating above it. Moving, resizing or hiding a window never resizes or re-renders the WebGL canvas, and never unmounts the YouTube host — hiding a window only stops it painting and taking input.

Pausing is the point of the product: the paused state is an inspection playground where the stage, the cue timeline and the script cross-link.

## 2. Two views

| View | What it shows |
| :-- | :-- |
| **Film & Diorama** (default) | The diorama, the reference film, the compact play panel, and the stage-camera monitor. The Timeline window is hidden. |
| **Details** | The full arrangement: reference film top-left, script beside it, inspector top-right, timeline centred along the bottom edge. |

Switching a view only changes which windows are shown. The film window has a **separate rectangle per view** — bottom-left at a quarter of the stage width in Film & Diorama, top-left at its own size in Details — so moving or resetting it in one view leaves the other untouched. The stage-camera monitor is mounted only in Film & Diorama and only while it is visible, so a hidden monitor costs no context, no textures and no loop.

## 3. Window chrome

Every window has the same 32px title bar: its icon and name, whatever actions belong to that window alone (the script's `Full script`), then the shared **opacity slider**, a **Reset** button and a **hide** button. There is no per-window settings menu.

- **Opacity** is one continuous range from 40 to 100 % in steps of 10, and its value is **shared**: moving it in any window moves every window at once. It fades whole windows, text included, so the diorama reads through them, and the choice is remembered across reloads.
- **Reset** puts that window alone back at its default position and size.
- **Hide** stops the window painting and taking input without unmounting it. It comes back from the bar's window buttons, from the header settings, from `Show all`, or with `V` / `C`.
- **Resize** works from all four corners: the dragged corner follows the pointer, the opposite corner stays anchored, and growth stops at the stage edge the anchored side is pinned to. The film window holds 16:9 and reads a corner drag from its horizontal travel; the Timeline stretches its lanes; the script window resizes in `Full script` too.
- The reference film window carries no transport of its own — camera views and replay live with the play panel.

## 4. Header & settings

The 48px bar has three zones: the title with its author credit and profile links on the left, the **view switch** in the middle (**Film & Diorama** / **Details**), and the controls on the right. A player-error chip appears beside the title only while there is an error, and the camera switch is not in the bar.

The right-hand controls are three categories. A vertical hairline (`--border-main`) divides one category from the next, with `12px` of air on either side of it, while the controls inside a category sit `6px` apart — the groups read as groups, not as one run of buttons.

- **Windows** — two neutral icon pills that show or hide the **Reference film** (`V`) and the **Stage camera** (`C`). A pill is pressed while its window is on screen, so the bar always states what is showing. The stage-camera pill is inert in **Details**, where that window is never mounted, and both are inert while the whole HUD is hidden (`H`); an inert pill stays focusable and says why in its tooltip rather than going silently dead.
- **Help** (`?`) — a tinted **circle** in the help accent, so it never reads as the options button.
- **Settings** — the bar's one **filled** pill, so it reads as *options* at a glance.

Each category has its own shape and fill: a stateful neutral pill, a tinted circle, a filled pill. Nothing in the bar depends on the icon alone to say which is which.

The **help modal** renders [`docs/HELP.md`](HELP.md), the user-facing how-to, from a Markdown file bundled at build time, so it needs no network. It is a centred window over a scrim, portalled above the header and every HUD window: a press on the scrim or `Esc` closes it, `Tab` stays inside it, and while it is open the app's single-key shortcuts do not fire behind it. Nothing underneath unmounts, so the film host and the master clock carry on, and closing it hands the keyboard back exactly as a popover does.

The **Settings** popover is the single place for everything that is not a camera view:

- **HUD** — show or hide the whole HUD (`H`) and choose which panels are displayed (the film is `V`). Panel choice is remembered across reloads.
- **3D look** — **Stage**: the **Textured** look, a procedurally painted lecture hall, or the **Blueprint** diorama (flat mannequins over the metric floor grid). **Figures**: the same choice for the two characters, independently of the stage. **The stage opens Textured and the figures Blueprint**; a look the user has chosen is remembered and wins over that default. Floor marks stay blueprint in every combination, and blocking, cameras and the clock are untouched.
- **Motion** — **System** (follow the OS `prefers-reduced-motion`), **Full** or **Reduced**.
- **Footer** — the clock status (`youtube · playing`), active cue and Sub-State counts, and `Reset HUD`, which restores positions, panel choice and window opacity together.

While a popover has focus its controls own only the keys they use: Space and Enter activate the focused control instead of reaching the global play shortcut, Escape closes it, and tabbing out closes it. Every other shortcut keeps working. Closing a menu with the pointer hands the whole keyboard back; a keyboard user keeps focus on the button.

## 5. Stage pointer contract

The diorama is the app's only direct-manipulation surface, and it answers the pointer **only where the choreography does**: the entities the blocking or a shot uses (Mark, Robert, the metronome) plus the stage camera. Everything else is set dressing — the riser, the chalkboard, the desk, the lamp, the floor marks — and carries no pointer handlers, so the pointer passes through it and a click on it clears the selection like a click on the empty stage. The script and the Inspector still cross-link to every entity, pickable or not.

- **Hover** — a pickable entity or the stage camera shows its name in a tooltip, takes the pointer cursor and gets a light marker: a ring on the ground under figures and floor marks, an outline on the top face of props (the camera body glows instead). The marker is a core stroke with a contrasting edge, so it reads on light and dark surfaces alike. Wherever the view can be orbited the cursor reads `grab`, and `grabbing` during a drag.
- **Click** — selects the nearest pickable object under the pointer, which keeps the amber marker; the Inspector, the script and the timeline cross-link to it. A drag that happens to start and end on the same object orbits the view without selecting it.
- **Double-click** — frames the object in Free Orbit, the same as `Focus in 3D` in the Inspector.
- **Click the empty stage**, or press `Esc` — clears the selection.
- **Orbit / zoom / pan** — drag, wheel and right-drag in Free Orbit, and in Scripted view while paused. The scripted camera stays locked during playback.
- Only the camera **body** is clickable. The frustum rays and the translucent focus plane are illustrations, and a click passes through them.

## 6. Camera views & the view row

One compact horizontal row docked above the top-left corner of the play panel: **Reset** (`R`), then **Scripted** (`1`), **Orbit** (`2`) and **Stage** (`3`) — single words at the smallest type step, each showing its key.

- **Reset** always switches to **Free Orbit** and cuts the camera to one fixed front view of the stage (centred on the stage's centre line, from the house side, the whole hall in frame), whatever the playhead is doing and whatever view was active. **The app opens in exactly that state**, so a refresh shows what Reset shows.
- The row belongs to the play panel it sits on: in Film & Diorama it rides above the transport and leaves when the panel collapses to the scrubber; in Details it rides above the Timeline window, moving, resizing and hiding with it. It flips below its window when there is less than `32px` of room above.
- `R` and `1`–`3` work in both views regardless. Camera switches are `0ms` cuts; scrub, seek and frame step stay instant.

## 7. The play panel

In Film & Diorama the play panel is docked bottom-centre over the diorama: **Play / Pause**, **Replay** (back to `0.0s`, then play), **speed** (a popover with `0.5× / 1× / 1.5×`), **Mute** and the timecode over one scrub track, plus a control that collapses the panel to that scrub track alone.

- The panel's width is the same at every speed — the speed trigger holds a fixed minimum width, so the label changing from `1×` to `0.5×` moves nothing.
- The scrub track carries a playhead dot that follows the clock. Collapsed, the panel is one slim line: the track still takes a click anywhere along it to seek, with the dot and a small expand control beside it.
- Frame stepping stays in the Details view's Timeline header and on `[` / `]`.

## 8. Motion language

Motion is **UI-only**: the 3D stage, the master clock and the instant cut/seek contracts are never animated.

- **Tokens** (`src/design/motion.ts`): durations `0 / 120 / 200 / 300 ms` (instant / fast / base / slow) and three easings.
- **Property policy:** animate `opacity`, `transform` and colour only. No layout properties, no `filter` / `backdrop-filter`, no `transition-all`.
- **Keyframe allowlist:** `obs-fade-in`, `obs-popover-in`, `obs-tooltip-in`. Nothing else animates on mount.
- **Enter / exit:** enter and exit where the node stays mounted (windows, opacity), enter-only where it unmounts (popovers, the diorama tooltip). Closing a popover stays instant so a closed menu renders none of its content.
- **Never animated:** timecode text, shot readout text, the playhead needle, script auto-scroll, and window drag or resize — a `transform` transition on a window would rubber-band the drag.
- **Reduced motion:** `Reduced` collapses every motion token to `0ms` and drops the transform entrances. The choice is stored under `fof-motion-pref-v1` and applied as `data-motion="full|reduced"` on the app root; `System` follows the OS media query live.

## 9. Colour & contrast

One palette (`src/design/palette.ts`) is emitted into `src/design/tokens.generated.css` and consumed by the 2D HUD and the 3D stage alike, so a refresh cannot move one without the other. The 3D layer changes colour only: no geometry, material, light or camera.

- **Cue categories and script tokens share one colour language.** Each cue category maps onto a ScriptFlow phase or syntax token — `shot` → continuity, `action` → logic, `audio` → aesthetic, `dialogue` → the dialogue token, `environment` → opening — so a cue badge, its timeline bar and the matching script token are the same hue. A **resting** cue bar uses the category's outline tone and an **active** one its text tone, so the active set differs in tone as well as in position.
- **Contrast floors** (`tests/contrast.test.ts`): every declared text-on-surface pair ≥ 4.5:1, and non-text UI that identifies a control, a state or a badge ≥ 3:1 — control borders, badge and token outlines, the danger border, source-match borders, the playhead, the focus ring and the 3D markers.
- **The header's help accent is its own token.** `--help-bg` / `--help-text` / `--help-border` tint the `?` trigger and nothing else; they are not a phase or syntax token, so the help button never joins the cue colour language, and the contrast audit holds them to the same floors as every other declared pair.
- **Structural hairlines are exempt by design.** `--border-main`, `--border-subtle` and `--tok-rail` divide surfaces and identify nothing.
- **The stage reads no DOM.** The diorama backdrop (a slightly dimmed tone with a dot grid) is painted by the page behind the transparent canvas; the blueprint floor is a soft pool that dissolves into it. No image files are shipped — every textured surface is painted at runtime from fixed seeds.

## 10. Attention & access

- **Auto-hide:** while playing, the three text panels fade out after ~2.6s without pointer or key activity and return on any input or on pause. The film window stays visible so comparison continues.
- **Persistence:** window positions, sizes, panel choice, opacity, view, camera look and motion preference live in `localStorage`; `Reset HUD` restores the default arrangement.
- **Desktop only:** on a narrow or touch viewport the app renders a notice whose copyable link is the URL of the page the visitor is on, instead of mounting the stage. No deployment URL is hard-coded.
- **Shortcuts** are ignored while typing in an `<input>`, `<textarea>`, `<select>` or contenteditable node, and when Ctrl/Alt/Meta is held. The full table is in the [`README`](../README.md#keyboard-shortcuts).

Known limitations — unverified YouTube playback, one theme, trimmed stage layer — are listed in the [`README`](../README.md#known-limitations).
