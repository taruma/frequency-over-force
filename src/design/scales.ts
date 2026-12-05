/**
 * Design scales — the single source for every type step, size, corner radius,
 * elevation and tracking value the HUD uses.
 *
 * Pure data: no React, DOM or browser imports. `scripts/emit-design-tokens.ts`
 * turns it into `src/design/tokens.generated.css`, so Tailwind's named utilities
 * resolve to these values and nothing else. Components may only use the steps
 * declared here; `tests/scale-adoption.test.ts` enforces it.
 */

/**
 * Type steps, smallest first: a 1px ladder from 9 to 14. `xs` and `sm` keep
 * Tailwind's own names and values, so the existing `text-xs` / `text-sm` usages
 * stay on the scale. No named step carries a line height: like the arbitrary sizes
 * they replace, they set the font size and inherit the line height. (Tailwind's own
 * `text-xs` / `text-sm` do set one, and read `--tw-leading` first, so a
 * `leading-*` utility still wins.)
 */
export const TYPE_STEPS = {
  micro: '9px',
  mini: '10px',
  normal: '11px',
  xs: '0.75rem',
  heading: '13px',
  sm: '0.875rem',
} as const;

export type TypeStep = keyof typeof TYPE_STEPS;

/**
 * Named spacing keys (`--spacing-*`): the control sizes and the timeline
 * hairlines. Tailwind turns each key into `h-*`, `w-*`, `min-w-*`, `max-w-*`
 * and `size-*` utilities.
 */
export const SPACING_KEYS = {
  /** Header icon buttons and the profile links. */
  'ctl-mini': '22px',
  /** The icon pills. */
  'ctl-pill': '30px',
  /** The playhead needle. */
  needle: '1.5px',
  /** The narrowest a cue bar may draw. */
  'cue-bar': '2px',
  /** Optical nudge that lifts a continuation arrow onto its first text line. */
  'arrow-nudge': '1px',
  /** Top offset that aligns a Sub-State's short id with its first text line. */
  'id-gutter': '3px',
} as const;

export type SpacingKey = keyof typeof SPACING_KEYS;

/**
 * Named container keys (`--container-*`): the fixed and fluid widths. Tailwind
 * turns each key into `w-*`, `min-w-*` and `max-w-*` utilities.
 */
export const CONTAINER_KEYS = {
  'window-popover': '200px',
  popover: '300px',
  /** Narrow copy blocks: the hover tooltip and the player-error message. */
  copy: '260px',
  'shot-pill': 'clamp(260px,30vw,440px)',
  /** `calc()` needs spaces around its operators, or the browser drops the declaration. */
  'transport-strip': 'min(560px, calc(100% - 2rem))',
} as const;

export type ContainerKey = keyof typeof CONTAINER_KEYS;

/**
 * Corner radii. `sm` to `2xl` match Tailwind's defaults; `xs` and `full` carry the
 * two values the stylesheet used to spell out by hand (the source-match corner and
 * the scrollbar thumb).
 */
export const RADII = {
  xs: '2px',
  sm: '0.25rem',
  md: '0.375rem',
  lg: '0.5rem',
  xl: '0.75rem',
  '2xl': '1rem',
  full: '9999px',
} as const;

export type RadiusStep = keyof typeof RADII;

/**
 * One elevation system, two steps: `raised` for a control or a card that sits on a
 * surface, `overlay` for anything floating above the stage (popovers, the hover
 * tooltip, the HUD panels). Both are tinted with the theme's own ink, so a shadow
 * never reads as a grey smudge on the warm stone.
 */
export const ELEVATION = {
  raised: '0 1px 2px 0 rgb(28 25 23 / 0.06), 0 1px 1px -1px rgb(28 25 23 / 0.04)',
  overlay: '0 12px 32px -14px rgb(28 25 23 / 0.32)',
} as const;

export type ElevationStep = keyof typeof ELEVATION;

/** Inset elevation for pressed and active surfaces. */
export const INSET_ELEVATION = {
  pressed: 'inset 0 2px 4px rgb(28 25 23 / 0.06)',
} as const;

export type InsetElevationStep = keyof typeof INSET_ELEVATION;

/** Letter-spacing of the uppercase labels (`--tracking-*`). */
export const TRACKING = {
  /** Timeline lane headers. */
  lane: '0.14em',
  /** Popover and section labels. */
  label: '0.18em',
  /** Panel section titles. */
  title: '0.2em',
} as const;

export type TrackingStep = keyof typeof TRACKING;

/** The unit every numeric Tailwind spacing utility multiplies. */
export const SPACING_UNIT = '0.25rem';

/** Script reader body size, exposed as `--script-font-size`. */
export const SCRIPT_FONT_SIZE = '14px';
