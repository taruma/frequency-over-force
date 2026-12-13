/**
 * Shared class-name tokens, ported from ScriptFlow `src/ui/tokens/ui.ts`
 * (read-only reference) and trimmed to the patterns the observatory uses.
 * Keeping them in one module stops the panels from drifting apart.
 *
 * Every utility name here is a step declared in `src/design/` and emitted into
 * `tokens.generated.css` — type steps, radii, elevation, tracking, sizes and
 * motion. No literal design value lives in this file, and nothing is composed
 * at runtime: Tailwind only generates a utility it can read as a whole class
 * name in the source. `tests/scale-adoption.test.ts` fails on any step the
 * design layer does not declare.
 *
 * Borders follow one rule: `border-border-control` outlines a control or a badge
 * and clears 3:1; `border-border-main` and `border-border-subtle` only separate
 * regions and never carry meaning on their own.
 */

/** The motion language, as class strings. */
const MOTION = {
  /** Colour and shadow changes: hover, press, selection. */
  surface: 'transition-[color,background-color,border-color,box-shadow] motion-fast ease-out',
  /** The same, plus the press transform, for the controls that scale on press. */
  press: 'transition-[color,background-color,border-color,box-shadow,transform] motion-fast ease-out',
  /** Colour-only changes. */
  colors: 'transition-colors motion-fast ease-out',
  /** Opacity fade for the HUD master opacity. */
  fade: 'transition-opacity motion-base ease-out',
  /** Opacity fade for a window appearing or disappearing. */
  fadeSlow: 'transition-opacity motion-slow ease-out',
  /** The switch thumb sliding. */
  thumb: 'transition-transform motion-base ease-out',
  /** Enter animations for nodes that mount; exits stay instant. */
  enterFade: 'obs-fade-in',
  enterPopover: 'obs-popover-in',
  enterTooltip: 'obs-tooltip-in',
} as const;

/** Control sizes and fixed widths, as class strings. */
const SIZE = {
  controlMini: 'h-ctl-mini w-ctl-mini',
  controlPill: 'h-ctl-pill w-ctl-pill',
  shotPill: 'w-shot-pill',
  transportStrip: 'w-transport-strip',
  /** Narrow copy blocks: the hover tooltip and the player-error message. */
  copyMax: 'max-w-copy',
  /** The playhead needle and the narrowest a cue bar may draw. */
  needle: 'w-needle',
  cueBarMin: 'min-w-cue-bar',
} as const;

export const UI_TOKENS = {
  motion: MOTION,
  size: SIZE,

  layout: {
    appHeader:
      'relative z-40 grid h-12 shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 border-b border-border-main bg-surface px-3 text-text-main select-none',
    popover: `absolute right-0 top-full z-50 mt-2 w-popover rounded-xl border border-border-main bg-surface p-2 shadow-overlay ${MOTION.enterPopover}`,
    /** A window's own menu opens inside the window, which clips its overflow. */
    windowPopover: `absolute right-0 top-full z-40 mt-1.5 w-window-popover cursor-default rounded-lg border border-border-main bg-surface p-2 shadow-overlay ${MOTION.enterPopover}`,
    /** The Film & Diorama transport's menu opens upward: the strip sits on the bottom edge. */
    transportPopover: `absolute bottom-full left-0 z-50 mb-2 w-window-popover cursor-default rounded-lg border border-border-main bg-surface p-2 shadow-overlay ${MOTION.enterPopover}`,
    /**
     * The node the diorama's hover channel positions imperatively. The tooltip body is
     * its child because an animation outranks an inline `transform`: the enter keyframe
     * must never sit on the node that carries the `translate3d`.
     */
    stageTooltipAnchor: `pointer-events-none absolute left-0 top-0 z-10 w-max ${SIZE.copyMax}`,
    /** The hover tooltip's body: its text is written imperatively, its entrance is a keyframe. */
    stageTooltip: `rounded-lg border border-border-main bg-surface/95 px-2 py-1 shadow-overlay ${MOTION.enterTooltip}`,
    /** The hairline between two categories of header controls; it divides, it never identifies. */
    headerDivider: 'h-5 w-px shrink-0 bg-border-main',
    popoverSection: 'px-1.5 py-1.5',
    popoverLabel: 'px-1 text-mini font-black uppercase tracking-label text-text-faint',
    panel: 'flex min-h-0 min-w-0 flex-col bg-surface text-text-main',
    panelHeader:
      'flex h-9 shrink-0 items-center justify-between gap-2 border-b border-border-subtle bg-surface-subtle px-3',
    sectionTitle: 'text-mini font-black uppercase tracking-title text-text-faint',
    sectionTitleMini: 'text-mini font-black uppercase tracking-label text-text-faint',
    card: 'rounded-lg border border-border-main bg-surface',
    cardSubtle: 'rounded-lg border border-border-subtle bg-surface-subtle',
    stageFrame: 'relative min-h-0 min-w-0 overflow-hidden rounded-xl border border-border-main bg-app',
  },

  button: {
    primary: `px-3.5 py-2 bg-btn-primary-bg text-btn-primary-text rounded-xl text-xs font-semibold hover:bg-btn-primary-hover ${MOTION.colors} active:scale-95 shadow-raised cursor-pointer whitespace-nowrap shrink-0`,
    secondary: `px-3 py-1.5 bg-btn-secondary-bg text-btn-secondary-text rounded-xl border border-border-control text-xs font-semibold hover:bg-btn-secondary-hover ${MOTION.colors} active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0`,
    actionPill: `flex items-center gap-1.5 px-2.5 py-1.5 bg-surface hover:bg-surface-subtle text-text-body rounded-lg text-xs font-medium ${MOTION.colors} active:scale-95 border border-border-control shadow-raised cursor-pointer whitespace-nowrap shrink-0`,
    actionPillActive: `flex items-center gap-1.5 px-2.5 py-1.5 bg-btn-primary-bg text-btn-primary-text rounded-lg text-xs font-medium ${MOTION.colors} active:scale-95 border border-btn-primary-bg shadow-raised cursor-pointer whitespace-nowrap shrink-0`,
    miniPill: `inline-flex items-center gap-1 rounded-md border border-border-control bg-surface px-1.5 py-0.5 font-mono text-mini font-medium text-text-muted hover:bg-surface-subtle hover:text-text-main ${MOTION.colors} cursor-pointer whitespace-nowrap shrink-0`,
    headerAction: `inline-flex h-ctl-mini shrink-0 items-center gap-1 rounded-md border border-border-control bg-surface px-1.5 font-mono text-mini font-medium text-text-muted ${MOTION.colors} hover:bg-surface-subtle hover:text-text-main cursor-pointer whitespace-nowrap`,
    headerIcon: `inline-flex ${SIZE.controlMini} shrink-0 items-center justify-center rounded-md border border-border-control bg-surface text-text-muted ${MOTION.colors} hover:bg-surface-subtle hover:text-text-main cursor-pointer`,
    headerIconActive: `inline-flex ${SIZE.controlMini} shrink-0 items-center justify-center rounded-md border border-border-control bg-surface-muted text-text-main inset-shadow-pressed ${MOTION.colors} cursor-pointer`,
    menuAction: `w-full cursor-pointer rounded-md px-1.5 py-1 text-left text-normal font-medium text-text-muted ${MOTION.colors} hover:bg-surface-subtle hover:text-text-main`,
    miniPillActive: `inline-flex items-center gap-1 rounded-md border border-btn-primary-bg bg-btn-primary-bg px-1.5 py-0.5 font-mono text-mini font-semibold text-btn-primary-text ${MOTION.colors} cursor-pointer whitespace-nowrap shrink-0`,
    iconPill: `inline-flex items-center justify-center ${SIZE.controlPill} bg-surface hover:bg-surface-subtle text-text-muted hover:text-text-main rounded-xl ${MOTION.press} active:scale-95 border border-border-control shadow-raised cursor-pointer shrink-0`,
    toggleChip: `flex items-center gap-1.5 rounded-lg border border-border-control bg-surface px-2 py-1.5 text-left text-xs font-medium text-text-muted ${MOTION.colors} hover:bg-surface-subtle hover:text-text-main cursor-pointer`,
    toggleChipActive: `flex items-center gap-1.5 rounded-lg border border-btn-primary-bg bg-btn-primary-bg px-2 py-1.5 text-left text-xs font-semibold text-btn-primary-text ${MOTION.colors} cursor-pointer`,
    switchTrack: `relative h-4 w-7 shrink-0 rounded-full ${MOTION.colors}`,
    switchThumb: `absolute left-0 top-0.5 h-3 w-3 rounded-full bg-surface shadow-raised ${MOTION.thumb}`,
    iconPillActive: `inline-flex items-center justify-center ${SIZE.controlPill} bg-surface-muted text-text-main rounded-xl ${MOTION.press} active:scale-95 border border-border-control inset-shadow-pressed cursor-pointer shrink-0`,
    /**
     * The header's window toggles: neutral, and pressed while that window is on screen.
     * A toggle that cannot act stays focusable and says why in its tooltip, so
     * `aria-disabled` carries the state instead of `disabled`.
     */
    windowToggle: `inline-flex items-center justify-center ${SIZE.controlPill} rounded-xl border border-border-control bg-surface text-text-muted hover:bg-surface-subtle hover:text-text-main ${MOTION.press} active:scale-95 shadow-raised cursor-pointer shrink-0 aria-disabled:cursor-not-allowed aria-disabled:opacity-50`,
    windowToggleActive: `inline-flex items-center justify-center ${SIZE.controlPill} rounded-xl border border-border-control bg-surface-muted text-text-main inset-shadow-pressed ${MOTION.press} cursor-pointer shrink-0 aria-disabled:cursor-not-allowed aria-disabled:opacity-50`,
    /** The header's help trigger: a tinted circle, so it never reads as the options button. */
    helpPill: `inline-flex items-center justify-center ${SIZE.controlPill} rounded-full border border-help-border bg-help-bg text-help-text hover:bg-surface-hover ${MOTION.press} active:scale-95 shadow-raised cursor-pointer shrink-0`,
    helpPillActive: `inline-flex items-center justify-center ${SIZE.controlPill} rounded-full border border-help-border bg-surface-hover text-help-text inset-shadow-pressed ${MOTION.press} cursor-pointer shrink-0`,
    /** The header's options trigger: the bar's one filled control, so it reads as options at a glance. */
    optionsPill: `inline-flex items-center justify-center ${SIZE.controlPill} rounded-xl border border-btn-primary-bg bg-btn-primary-bg text-btn-primary-text hover:bg-btn-primary-hover ${MOTION.press} active:scale-95 shadow-raised cursor-pointer shrink-0`,
    optionsPillActive: `inline-flex items-center justify-center ${SIZE.controlPill} rounded-xl border border-btn-primary-bg bg-btn-primary-hover text-btn-primary-text inset-shadow-pressed ${MOTION.press} cursor-pointer shrink-0`,
    /** An icon pill that carries a label, such as the transport's speed trigger. */
    labeledPill: `inline-flex h-ctl-pill shrink-0 items-center justify-center gap-1 rounded-xl border border-border-control bg-surface px-2.5 font-mono text-xs font-medium text-text-muted hover:bg-surface-subtle hover:text-text-main ${MOTION.press} active:scale-95 shadow-raised cursor-pointer whitespace-nowrap`,
    labeledPillActive: `inline-flex h-ctl-pill shrink-0 items-center justify-center gap-1 rounded-xl border border-border-control bg-surface-muted px-2.5 font-mono text-xs font-medium text-text-main ${MOTION.press} active:scale-95 inset-shadow-pressed cursor-pointer whitespace-nowrap`,
    segmentedGroup:
      'flex items-center bg-surface-muted p-0.5 rounded-xl border border-border-control shadow-raised shrink-0',
    segmentedItem: `flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-transparent text-xs font-medium text-text-muted hover:text-text-main hover:bg-surface/60 ${MOTION.colors} active:scale-95 cursor-pointer whitespace-nowrap shrink-0`,
    segmentedItemActive: `flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-border-control text-xs font-semibold bg-surface text-text-main shadow-raised ${MOTION.colors} cursor-pointer whitespace-nowrap shrink-0`,
    /** The compact view row: one word per button, at the smallest type step. */
    segmentedItemMini: `flex items-center gap-1 px-1.5 py-0.5 rounded-lg border border-transparent text-mini font-medium text-text-muted hover:text-text-main hover:bg-surface/60 ${MOTION.colors} active:scale-95 cursor-pointer whitespace-nowrap shrink-0`,
    segmentedItemMiniActive: `flex items-center gap-1 px-1.5 py-0.5 rounded-lg border border-border-control text-mini font-semibold bg-surface text-text-main shadow-raised ${MOTION.colors} cursor-pointer whitespace-nowrap shrink-0`,
  },

  /** Key-cap hint for a shortcut, shown inside the control it belongs to. */
  kbd: 'inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded border border-border-control bg-surface px-1 font-mono text-mini font-medium leading-none text-text-faint',

  chip: {
    mono: 'inline-flex items-center rounded border border-border-control bg-surface-subtle px-1.5 py-0.5 font-mono text-mini font-medium tabular-nums text-text-muted whitespace-nowrap',
    monoStrong:
      'inline-flex items-center rounded border border-border-control bg-surface px-1.5 py-0.5 font-mono text-mini font-semibold tabular-nums text-text-main whitespace-nowrap',
    phaseBadge:
      'inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-normal font-semibold tracking-tight shrink-0',
  },
} as const;
