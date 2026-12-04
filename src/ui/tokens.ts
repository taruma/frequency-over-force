/**
 * Shared class-name tokens, ported from ScriptFlow `src/ui/tokens/ui.ts`
 * (read-only reference) and trimmed to the patterns the observatory uses.
 * Keeping them in one module stops the panels from drifting apart.
 */
export const UI_TOKENS = {
  layout: {
    appHeader:
      'relative h-12 border-b border-border-main bg-surface flex items-center justify-between gap-3 px-3 shrink-0 z-40 text-text-main select-none',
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
    miniPillActive:
      'inline-flex items-center gap-1 rounded-md border border-btn-primary-bg bg-btn-primary-bg px-1.5 py-0.5 font-mono text-[10px] font-semibold text-btn-primary-text transition-colors cursor-pointer whitespace-nowrap shrink-0',
    iconPill:
      'inline-flex items-center justify-center h-[30px] w-[30px] bg-surface hover:bg-surface-subtle text-text-muted hover:text-text-main rounded-xl transition-all active:scale-95 border border-border-main shadow-2xs cursor-pointer shrink-0',
    iconPillWide:
      'inline-flex items-center justify-center h-[30px] gap-1.5 px-2.5 bg-surface hover:bg-surface-subtle text-text-muted hover:text-text-main rounded-xl transition-all active:scale-95 border border-border-main shadow-2xs cursor-pointer shrink-0',
    iconPillActive:
      'inline-flex items-center justify-center h-[30px] w-[30px] bg-surface-muted text-text-main rounded-xl transition-all active:scale-95 border border-border-main shadow-inner cursor-pointer shrink-0',
    segmentedGroup:
      'flex items-center bg-surface-muted p-0.5 rounded-xl border border-border-main shadow-2xs shrink-0',
    segmentedItem:
      'flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-text-muted hover:text-text-main hover:bg-surface/60 transition-colors active:scale-95 cursor-pointer whitespace-nowrap shrink-0',
    segmentedItemActive:
      'flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-surface text-text-main shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0',
  },

  chip: {
    mono: 'inline-flex items-center rounded border border-border-main bg-surface-subtle px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-text-muted whitespace-nowrap',
    monoStrong:
      'inline-flex items-center rounded border border-border-main bg-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-text-main whitespace-nowrap',
    phaseBadge:
      'inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10.5px] font-semibold tracking-tight shrink-0',
  },
} as const;
