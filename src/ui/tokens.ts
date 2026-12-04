/**
 * Shared class-name tokens, ported from ScriptFlow `src/ui/tokens/ui.ts`
 * (read-only reference) and trimmed to the patterns the observatory uses.
 * Keeping them in one module stops the panels from drifting apart.
 */
export const UI_TOKENS = {
  layout: {
    appHeader:
      'relative z-40 grid h-12 shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 border-b border-border-main bg-surface px-3 text-text-main select-none',
    /** Detached active-shot island: its width is fixed per viewport so shot cuts never shift the bar. */
    shotReadout:
      'flex h-[30px] w-[clamp(260px,26vw,360px)] items-center gap-2 rounded-full border border-border-main bg-surface-subtle px-3 shadow-2xs',
    popover:
      'absolute right-0 top-[calc(100%+8px)] z-50 w-[300px] rounded-xl border border-border-main bg-surface p-2 shadow-lg',
    /** A window's own menu opens inside the window, which clips its overflow. */
    windowPopover:
      'absolute right-0 top-[calc(100%+6px)] z-40 w-[200px] cursor-default rounded-lg border border-border-main bg-surface p-2 shadow-lg',
    popoverSection: 'px-1.5 py-1.5',
    popoverLabel: 'px-1 text-[9.5px] font-black uppercase tracking-[0.18em] text-text-faint',
    panel: 'flex min-h-0 min-w-0 flex-col bg-surface text-text-main',
    panelHeader:
      'flex h-9 shrink-0 items-center justify-between gap-2 border-b border-border-subtle bg-surface-subtle px-3',
    sectionTitle: 'text-[10px] font-black uppercase tracking-[0.2em] text-text-faint',
    sectionTitleMini: 'text-[9.5px] font-black uppercase tracking-[0.18em] text-text-faint',
    card: 'rounded-lg border border-border-main bg-surface',
    cardSubtle: 'rounded-lg border border-border-subtle bg-surface-subtle',
    stageFrame: 'relative min-h-0 min-w-0 overflow-hidden rounded-xl border border-border-main bg-app',
  },

  button: {
    primary:
      'px-3.5 py-2 bg-btn-primary-bg text-btn-primary-text rounded-xl text-xs font-semibold hover:bg-btn-primary-hover transition-colors active:scale-95 shadow-xs cursor-pointer whitespace-nowrap shrink-0',
    secondary:
      'px-3 py-1.5 bg-btn-secondary-bg text-btn-secondary-text rounded-xl text-xs font-semibold hover:bg-btn-secondary-hover transition-colors active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0',
    actionPill:
      'flex items-center gap-1.5 px-2.5 py-1.5 bg-surface hover:bg-surface-subtle text-text-body rounded-lg text-xs font-medium transition-colors active:scale-95 border border-border-main shadow-2xs cursor-pointer whitespace-nowrap shrink-0',
    actionPillActive:
      'flex items-center gap-1.5 px-2.5 py-1.5 bg-btn-primary-bg text-btn-primary-text rounded-lg text-xs font-medium transition-colors active:scale-95 border border-btn-primary-bg shadow-2xs cursor-pointer whitespace-nowrap shrink-0',
    miniPill:
      'inline-flex items-center gap-1 rounded-md border border-border-main bg-surface px-1.5 py-0.5 font-mono text-[10px] font-medium text-text-muted hover:bg-surface-subtle hover:text-text-main transition-colors cursor-pointer whitespace-nowrap shrink-0',
    headerAction:
      'inline-flex h-[22px] shrink-0 items-center gap-1 rounded-md border border-border-main bg-surface px-1.5 font-mono text-[10px] font-medium text-text-muted transition-colors hover:bg-surface-subtle hover:text-text-main cursor-pointer whitespace-nowrap',
    headerIcon:
      'inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-md border border-border-main bg-surface text-text-muted transition-colors hover:bg-surface-subtle hover:text-text-main cursor-pointer',
    headerIconActive:
      'inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-md border border-border-main bg-surface-muted text-text-main shadow-inner transition-colors cursor-pointer',
    menuAction:
      'w-full cursor-pointer rounded-md px-1.5 py-1 text-left text-[11px] font-medium text-text-muted transition-colors hover:bg-surface-subtle hover:text-text-main',
    miniPillActive:
      'inline-flex items-center gap-1 rounded-md border border-btn-primary-bg bg-btn-primary-bg px-1.5 py-0.5 font-mono text-[10px] font-semibold text-btn-primary-text transition-colors cursor-pointer whitespace-nowrap shrink-0',
    iconPill:
      'inline-flex items-center justify-center h-[30px] w-[30px] bg-surface hover:bg-surface-subtle text-text-muted hover:text-text-main rounded-xl transition-all active:scale-95 border border-border-main shadow-2xs cursor-pointer shrink-0',
    toggleChip:
      'flex items-center gap-1.5 rounded-lg border border-border-main bg-surface px-2 py-1.5 text-left text-xs font-medium text-text-muted transition-colors hover:bg-surface-subtle hover:text-text-main cursor-pointer',
    toggleChipActive:
      'flex items-center gap-1.5 rounded-lg border border-btn-primary-bg bg-btn-primary-bg px-2 py-1.5 text-left text-xs font-semibold text-btn-primary-text transition-colors cursor-pointer',
    switchTrack: 'relative h-4 w-7 shrink-0 rounded-full transition-colors',
    switchThumb: 'absolute left-0 top-0.5 h-3 w-3 rounded-full bg-surface shadow-2xs transition-transform',
    iconPillActive:
      'inline-flex items-center justify-center h-[30px] w-[30px] bg-surface-muted text-text-main rounded-xl transition-all active:scale-95 border border-border-main shadow-inner cursor-pointer shrink-0',
    segmentedGroup:
      'flex items-center bg-surface-muted p-0.5 rounded-xl border border-border-main shadow-2xs shrink-0',
    segmentedItem:
      'flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-text-muted hover:text-text-main hover:bg-surface/60 transition-colors active:scale-95 cursor-pointer whitespace-nowrap shrink-0',
    segmentedItemActive:
      'flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-surface text-text-main shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0',
  },

  /** Key-cap hint for a shortcut, shown inside the control it belongs to. */
  kbd: 'inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded border border-border-main bg-surface px-1 font-mono text-[9.5px] font-medium leading-none text-text-faint',

  chip: {
    mono: 'inline-flex items-center rounded border border-border-main bg-surface-subtle px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-text-muted whitespace-nowrap',
    monoStrong:
      'inline-flex items-center rounded border border-border-main bg-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-text-main whitespace-nowrap',
    phaseBadge:
      'inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10.5px] font-semibold tracking-tight shrink-0',
  },
} as const;
