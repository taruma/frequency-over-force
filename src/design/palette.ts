/**
 * The single source for the light theme ("Warm Stone"): the semantic colours the
 * stylesheet exposes, the Tailwind colour bridge, and the tones the 3D diorama
 * resolves. Pure data — `scripts/emit-design-tokens.ts` writes the CSS from it and
 * `src/stage/dioramaTheme.ts` reads the diorama tones from it, so the 2D surfaces
 * and the 3D backdrop move together.
 *
 * Every text token clears 4.5:1 on the surfaces it can sit on and every border,
 * badge outline, marker and state colour clears 3:1; `tests/contrast.test.ts`
 * asserts the whole declared set.
 */
export const SEMANTIC_COLORS = {
  // Surfaces
  '--app-bg': '#f5f5f4',
  '--surface': '#ffffff',
  '--surface-subtle': '#fafaf9',
  '--surface-muted': '#f5f5f4',
  '--surface-hover': '#e7e5e4',
  '--surface-dark': '#1c1917',

  // Borders
  /** Structural separation — cards, panels, window frames. Never the only cue. */
  '--border-main': '#e7e5e4',
  '--border-subtle': '#f5f5f4',
  '--border-subtle-trans': 'rgba(231, 229, 228, 0.4)',
  /** The outline of an interactive control or a badge: 3:1 on every surface. */
  '--border-control': '#918884',

  // Text ramp
  '--text-main': '#1c1917',
  '--text-body': '#292524',
  '--text-muted': '#6a6460',
  '--text-faint': '#776f6a',

  // Focus ring
  '--focus-ring': '#78716c',

  // Buttons
  '--btn-primary-bg': '#1c1917',
  '--btn-primary-text': '#ffffff',
  '--btn-primary-hover': '#292524',
  '--btn-secondary-bg': '#f5f5f4',
  '--btn-secondary-text': '#57534e',
  '--btn-secondary-hover': '#e7e5e4',

  // Overlays
  '--overlay-bg': 'rgba(28, 25, 23, 0.4)',
  '--overlay-heavy': 'rgba(28, 25, 23, 0.6)',

  // Danger
  '--danger': '#b42318',
  '--danger-bg': '#fef3f2',
  '--danger-border': '#fb473c',

  // Help — the header's `?` trigger only. It is deliberately not a phase or syntax
  // token, so it never joins the cue colour language the timeline and script share.
  '--help-bg': '#eef2ff',
  '--help-text': '#3730a3',
  '--help-border': '#4f46e5',

  // Macro-Block phase badges
  '--phase-intent-bg': '#fffbeb',
  '--phase-intent-text': '#b45309',
  '--phase-intent-border': '#a78603',
  '--phase-logic-bg': '#f0f9ff',
  '--phase-logic-text': '#0369a1',
  '--phase-logic-border': '#0691da',
  '--phase-aesthetic-bg': '#ecfdf5',
  '--phase-aesthetic-text': '#047857',
  '--phase-aesthetic-border': '#159e5f',
  '--phase-opening-bg': '#f0fdfa',
  '--phase-opening-text': '#0f766e',
  '--phase-opening-border': '#0e9c81',
  '--phase-execution-bg': '#fff1f2',
  '--phase-execution-text': '#be123c',
  '--phase-execution-border': '#fb435a',
  '--phase-continuity-bg': '#faf5ff',
  '--phase-continuity-text': '#7e22ce',
  '--phase-continuity-border': '#ae65ff',
  '--phase-slate-bg': '#f1f5f9',
  '--phase-slate-text': '#475569',
  '--phase-slate-border': '#718cad',

  // Inline v0.4.0 syntax tokens
  '--tok-tag-text': '#0271aa',
  '--tok-tag-bg': '#e0f2fe',
  '--tok-tag-border': '#068dd4',
  '--tok-cam-text': '#0369a1',
  '--tok-cam-bg': '#f0f9ff',
  '--tok-cam-border': '#0592d6',
  '--tok-ref-text': '#04815a',
  '--tok-ref-bg': '#ecfdf5',
  '--tok-ref-border': '#159e5f',
  '--tok-dial-text': '#b45309',
  '--tok-dial-bg': '#fffbeb',
  '--tok-dial-border': '#a78603',
  '--tok-foley-text': '#c2410c',
  '--tok-foley-bg': '#fff7ed',
  '--tok-foley-border': '#d27102',
  '--tok-score-text': '#6d28d9',
  '--tok-score-bg': '#f5f3ff',
  '--tok-score-border': '#8c75fc',
  '--tok-text-text': '#334155',
  '--tok-text-bg': '#f1f5f9',
  '--tok-text-border': '#718cad',
  '--tok-arrow': '#7c3aed',
  '--tok-speaker': '#0f172a',
  '--tok-verb': '#58667a',
  '--tok-rail': '#e7e5e4',
  '--tok-rail-hover': '#8b5cf6',
  '--tok-continuity': '#026ba1',

  // Selection, source match, playhead and selection ring
  '--selection-bg': 'rgba(14, 165, 233, 0.22)',
  '--source-match-bg': 'rgba(245, 158, 11, 0.22)',
  '--source-match-border': '#c86d06',
  '--source-match-active-bg': 'rgba(245, 158, 11, 0.46)',
  '--source-match-active-border': '#b26205',
} as const;

/** Literal colours the Tailwind `@theme` bridge adds on top of the semantic set. */
export const THEME_COLORS = {
  '--color-blueprint-accent': '#38bdf8',
  '--color-blueprint-stage-cam': '#f59e0b',
} as const;

/**
 * The Tailwind colour utilities the semantic set exposes (`bg-app`, `text-text-main`,
 * `border-border-main`, …). Each alias points at a semantic custom property, so a
 * palette change reaches every utility without touching a class name.
 */
export const TAILWIND_COLOR_ALIASES = {
  '--color-app': '--app-bg',
  '--color-surface': '--surface',
  '--color-surface-subtle': '--surface-subtle',
  '--color-surface-muted': '--surface-muted',
  '--color-surface-hover': '--surface-hover',
  '--color-surface-dark': '--surface-dark',
  '--color-border-main': '--border-main',
  '--color-border-subtle': '--border-subtle',
  '--color-border-subtle-trans': '--border-subtle-trans',
  '--color-border-control': '--border-control',
  '--color-text-main': '--text-main',
  '--color-text-body': '--text-body',
  '--color-text-muted': '--text-muted',
  '--color-text-faint': '--text-faint',
  '--color-btn-primary-bg': '--btn-primary-bg',
  '--color-btn-primary-text': '--btn-primary-text',
  '--color-btn-primary-hover': '--btn-primary-hover',
  '--color-btn-secondary-bg': '--btn-secondary-bg',
  '--color-btn-secondary-text': '--btn-secondary-text',
  '--color-btn-secondary-hover': '--btn-secondary-hover',
  '--color-overlay-bg': '--overlay-bg',
  '--color-overlay-heavy': '--overlay-heavy',
  '--color-danger': '--danger',
  '--color-danger-bg': '--danger-bg',
  '--color-danger-border': '--danger-border',
  '--color-help-bg': '--help-bg',
  '--color-help-text': '--help-text',
  '--color-help-border': '--help-border',
} as const;

/**
 * Light-theme tones the 3D diorama resolves. Tones that already exist in the semantic
 * set are read from it instead of being repeated, so a refresh cannot move the 2D
 * surfaces and leave the stage behind.
 */
export const DIORAMA_COLORS = {
  /** Backdrop and fog: a step dimmer than `--app-bg`, so HUD windows read as cards. */
  bg: '#e9e7e5',
  /** One dot of the backdrop's dot grid: `--text-main` at 13% alpha. */
  dot: 'rgba(28, 25, 23, 0.13)',
  /** Minor grid line: a touch darker than the backdrop, so it survives the dimmed floor. */
  gridCell: '#d8d5d1',
  /** Major grid line. */
  gridSection: '#cbc6c1',
  /** The stage boundary and the floor ring: the muted text tone. */
  borderLine: SEMANTIC_COLORS['--text-muted'],
  ringColor: SEMANTIC_COLORS['--text-muted'],
  /** Axis lines: the faint text tone. */
  axisLine: SEMANTIC_COLORS['--text-faint'],
  /** The stage floor: the app's surface white. */
  floorColor: SEMANTIC_COLORS['--surface'],
  /** Ground ring under the selected entity: the active source-match border. */
  selectionRing: SEMANTIC_COLORS['--source-match-active-border'],
} as const;

/** Opacities of the same theme: the floor pool and the stage boundary. */
export const DIORAMA_OPACITIES = {
  /** A soft pool under the stage, not a sheet: the dot grid stays visible around it. */
  floor: 0.55,
  border: 0.65,
} as const;
