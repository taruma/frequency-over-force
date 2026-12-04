import { useEffect, useRef, useState } from 'react';
import {
  HUD_OPACITY_LEVELS,
  HUD_PANEL_IDS,
  HUD_PANEL_LABELS,
  type HudPanelId,
  type HudVisibility,
} from './hudLayout';
import { CheckIcon, ColumnsIcon } from './icons';
import { UI_TOKENS } from './tokens';

export interface HudVisibilityMenuProps {
  visibility: HudVisibility;
  onTogglePanel: (id: HudPanelId) => void;
  onShowAll: () => void;
  /** Whole-panel opacity applied to every HUD window. */
  opacity: number;
  onSetOpacity: (value: number) => void;
}

/**
 * Header menu that chooses which HUD panels are displayed. Hiding a panel only
 * stops it painting and taking input: the panel and its children stay mounted,
 * so the YouTube host is never torn down.
 */
export function HudVisibilityMenu({
  visibility,
  onTogglePanel,
  onShowAll,
  opacity,
  onSetOpacity,
}: HudVisibilityMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const shown = HUD_PANEL_IDS.filter((id) => visibility[id]).length;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        title="Choose which HUD panels are displayed"
        aria-label="Choose which HUD panels are displayed"
        className={UI_TOKENS.button.iconPillWide}
      >
        <ColumnsIcon className="h-3.5 w-3.5" />
        <span className="font-mono text-[10px] font-medium tabular-nums">
          {shown}/{HUD_PANEL_IDS.length}
        </span>
      </button>

      {open && (
        <div
          role="menu"
          aria-label="HUD panels"
          className="absolute right-0 top-[calc(100%+6px)] z-50 w-52 rounded-xl border border-border-main bg-surface p-1.5 shadow-lg"
        >
          <div className="px-2 py-1 text-[9.5px] font-black uppercase tracking-[0.18em] text-text-faint">
            HUD panels
          </div>
          {HUD_PANEL_IDS.map((id) => (
            <button
              key={id}
              type="button"
              role="menuitemcheckbox"
              aria-checked={visibility[id]}
              onClick={() => onTogglePanel(id)}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-text-body transition-colors hover:bg-surface-subtle"
            >
              <span
                className={
                  'inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border ' +
                  (visibility[id]
                    ? 'border-btn-primary-bg bg-btn-primary-bg text-btn-primary-text'
                    : 'border-border-main bg-surface')
                }
              >
                {visibility[id] && <CheckIcon className="h-2.5 w-2.5" />}
              </span>
              <span className="truncate">{HUD_PANEL_LABELS[id]}</span>
            </button>
          ))}
          <div className="mt-1 border-t border-border-subtle pt-1">
            <div className="px-2 py-1 text-[9.5px] font-black uppercase tracking-[0.18em] text-text-faint">
              HUD opacity
            </div>
            <div
              role="group"
              aria-label="HUD opacity"
              className="flex items-center gap-1 px-2 pb-1"
            >
              {HUD_OPACITY_LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  aria-pressed={opacity === level}
                  onClick={() => onSetOpacity(level)}
                  className={
                    opacity === level ? UI_TOKENS.button.miniPillActive : UI_TOKENS.button.miniPill
                  }
                >
                  {Math.round(level * 100)}%
                </button>
              ))}
            </div>
          </div>
          <div className="mt-1 border-t border-border-subtle pt-1">
            <button
              type="button"
              onClick={onShowAll}
              className="w-full rounded-lg px-2 py-1.5 text-left text-xs font-medium text-text-muted transition-colors hover:bg-surface-subtle hover:text-text-main"
            >
              Show all panels
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
