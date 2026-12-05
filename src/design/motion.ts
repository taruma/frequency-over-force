/**
 * Motion language — durations, easings, what may be animated, the keyframe
 * allowlist and the reduced-motion resolver.
 *
 * Pure: no React, DOM, timers or browser globals. `scripts/emit-design-tokens.ts`
 * emits the durations, the easing theme keys, the keyframes and the
 * reduced-motion rules into `src/design/tokens.generated.css`.
 */

/** Durations in milliseconds. `instant` is the reduced-motion value. */
export const MOTION_DURATIONS = {
  instant: 0,
  fast: 120,
  base: 200,
  slow: 300,
} as const;

export type MotionDuration = keyof typeof MOTION_DURATIONS;

/**
 * Easing curves. `out` is the curve the waterfall rail already used
 * (`cubic-bezier(0.16, 1, 0.3, 1)`); it is the default for every transition.
 */
export const MOTION_EASINGS = {
  out: 'cubic-bezier(0.16, 1, 0.3, 1)',
  in: 'cubic-bezier(0.7, 0, 0.84, 0)',
  'in-out': 'cubic-bezier(0.65, 0, 0.35, 1)',
} as const;

export type MotionEasing = keyof typeof MOTION_EASINGS;

/** The CSS custom property that carries a duration step. */
export function motionDurationVar(step: MotionDuration): string {
  return `--motion-duration-${step}`;
}

/**
 * The only properties a transition may touch. Layout properties, `filter` and
 * `backdrop-filter` are never animated: the HUD floats over a WebGL canvas and
 * every extra composited layer costs a frame.
 */
export const ANIMATABLE_PROPERTIES = [
  'opacity',
  'transform',
  'color',
  'background-color',
  'border-color',
  'box-shadow',
] as const;

export interface MotionKeyframe {
  duration: MotionDuration;
  easing: MotionEasing;
  from: Readonly<Record<string, string>>;
  to: Readonly<Record<string, string>>;
}

/**
 * Enter animations, and nothing else that may animate on mount. A node that
 * appears from `display: none` does not run a transition, so these are
 * keyframes; exits stay instant.
 */
export const MOTION_KEYFRAMES = {
  'obs-fade-in': {
    duration: 'base',
    easing: 'out',
    from: { opacity: '0' },
    to: { opacity: '1' },
  },
  'obs-popover-in': {
    duration: 'base',
    easing: 'out',
    from: { opacity: '0', transform: 'translateY(-4px)' },
    to: { opacity: '1', transform: 'none' },
  },
  'obs-tooltip-in': {
    duration: 'fast',
    easing: 'out',
    from: { opacity: '0', transform: 'translateY(2px)' },
    to: { opacity: '1', transform: 'none' },
  },
} as const satisfies Record<string, MotionKeyframe>;

export type MotionKeyframeName = keyof typeof MOTION_KEYFRAMES;

/** What the user can choose in Settings: follow the OS, or pin a choice. */
export const MOTION_PREFERENCES = ['system', 'full', 'reduced'] as const;

export type MotionPreference = (typeof MOTION_PREFERENCES)[number];

export const DEFAULT_MOTION_PREFERENCE: MotionPreference = 'system';

export const MOTION_PREFERENCE_LABELS: Readonly<Record<MotionPreference, string>> = {
  system: 'System',
  full: 'Full',
  reduced: 'Reduced',
};

/** Parses a stored value; anything unknown falls back to following the OS. */
export function resolveStoredMotionPreference(raw: string | null | undefined): MotionPreference {
  return (MOTION_PREFERENCES as readonly string[]).includes(raw ?? '')
    ? (raw as MotionPreference)
    : DEFAULT_MOTION_PREFERENCE;
}

/** True when motion must be reduced: the OS setting unless the user pinned a choice. */
export function resolveMotionPreference(
  osPrefersReduced: boolean,
  preference: MotionPreference,
): boolean {
  if (preference === 'reduced') return true;
  if (preference === 'full') return false;
  return osPrefersReduced;
}
