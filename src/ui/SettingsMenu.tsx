import {
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import {
  FIGURE_LOOKS,
  FIGURE_LOOK_LABELS,
  STAGE_LOOKS,
  STAGE_LOOK_LABELS,
  type FigureLook,
  type StageLook,
} from '../stage/textured/stageLook';
import {
  HUD_OPACITY_LEVELS,
  HUD_PANEL_IDS,
  HUD_PANEL_LABELS,
  HUD_PANEL_SHORT_LABELS,
  type HudPanelId,
  type HudVisibility,
} from './hudLayout';
import { CheckIcon, SettingsIcon } from './icons';
import { UI_TOKENS } from './tokens';

export interface SettingsMenuProps {
  /** Whole-HUD visibility (the `H` shortcut). */
  hudEnabled: boolean;
  onToggleHud: () => void;
  visibility: HudVisibility;
  onTogglePanel: (id: HudPanelId) => void;
  onShowAll: () => void;
  /** Whole-panel opacity applied to every HUD window. */
  opacity: number;
  onSetOpacity: (value: number) => void;
  stageLook: StageLook;
  onSetStageLook: (look: StageLook) => void;
  figureLook: FigureLook;
  onSetFigureLook: (look: FigureLook) => void;
  /** Restores panel positions, panel choice and opacity together. */
  onResetHud: () => void;
  /** Read-only telemetry, kept out of the bar: the clock and what is firing right now. */
  status: { clock: string; activity: string };
}

interface SwitchRowProps {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: () => void;
}

function SwitchRow({ label, hint, checked, onChange }: SwitchRowProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-1 py-1.5 text-left text-xs text-text-body transition-colors hover:bg-surface-subtle"
    >
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {hint && <kbd className={UI_TOKENS.kbd}>{hint}</kbd>}
      <span
        aria-hidden="true"
        className={UI_TOKENS.button.switchTrack + (checked ? ' bg-btn-primary-bg' : ' bg-border-main')}
      >
        <span
          className={UI_TOKENS.button.switchThumb + (checked ? ' translate-x-3' : ' translate-x-0.5')}
        />
      </span>
    </button>
  );
}

interface ChoiceRowProps<T extends string> {
  label: string;
  value: T;
  options: readonly T[];
  labels: Readonly<Record<T, string>>;
  onChange: (value: T) => void;
}

function ChoiceRow<T extends string>({ label, value, options, labels, onChange }: ChoiceRowProps<T>) {
  return (
    <div className="flex items-center gap-2 py-1">
      <span className="min-w-0 flex-1 truncate text-xs text-text-body">{label}</span>
      <div role="group" aria-label={label} className={UI_TOKENS.button.segmentedGroup}>
        {options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            onClick={() => onChange(option)}
            className={
              value === option ? UI_TOKENS.button.segmentedItemActive : UI_TOKENS.button.segmentedItem
            }
          >
            {labels[option]}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * The header's single settings button. Everything that used to sit in the bar as
 * its own control — panel choice, HUD opacity, the stage and figure looks, the
 * layout reset — lives in one popover, grouped by what it changes.
 *
 * Hiding a panel only stops it painting and taking input: the panel and its
 * children stay mounted, so the YouTube host is never torn down.
 */
export function SettingsMenu({
  hudEnabled,
  onToggleHud,
  visibility,
  onTogglePanel,
  onShowAll,
  opacity,
  onSetOpacity,
  stageLook,
  onSetStageLook,
  figureLook,
  onSetFigureLook,
  onResetHud,
  status,
}: SettingsMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    // Escape must also work while focus sits outside the popover — after the control
    // that had focus was removed, for instance — where the React handler below never runs.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      triggerRef.current?.focus();
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  // Tabbing past the last control closes the popover instead of leaving it hanging open.
  // A null related target is the window losing focus, not the user leaving, so it
  // must not close: a click outside is handled by the pointerdown listener instead.
  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget;
    if (next && !event.currentTarget.contains(next)) setOpen(false);
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    // While the popover has focus its controls own the keyboard: Space and Enter
    // activate the focused control instead of reaching the global play shortcut.
    event.stopPropagation();
    if (event.key === 'Escape') {
      setOpen(false);
      triggerRef.current?.focus();
    }
  };

  const hiddenPanels = HUD_PANEL_IDS.filter((id) => !visibility[id]).length;

  return (
    <div ref={rootRef} onBlur={handleBlur} onKeyDown={handleKeyDown} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        onClick={() => setOpen((value) => !value)}
        title="Settings"
        aria-label="Settings"
        className={open ? UI_TOKENS.button.iconPillActive : UI_TOKENS.button.iconPill}
      >
        <SettingsIcon className="h-4 w-4" />
      </button>

      {open && (
        <div id={popoverId} role="dialog" aria-label="Settings" className={UI_TOKENS.layout.popover}>
          <section className={UI_TOKENS.layout.popoverSection}>
            <div className="flex items-center justify-between">
              <h2 className={UI_TOKENS.layout.popoverLabel}>HUD</h2>
              {hiddenPanels > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onShowAll();
                    // This button is about to disappear; keep focus on a control that stays.
                    rootRef.current?.querySelector<HTMLButtonElement>('[role="switch"]')?.focus();
                  }}
                  className="cursor-pointer px-1 text-[10px] font-semibold text-text-muted transition-colors hover:text-text-main"
                >
                  Show all
                </button>
              )}
            </div>

            <SwitchRow label="Show panels" hint="H" checked={hudEnabled} onChange={onToggleHud} />

            <div role="group" aria-label="HUD panels" className="mt-1 grid grid-cols-2 gap-1">
              {HUD_PANEL_IDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={visibility[id]}
                  aria-label={HUD_PANEL_LABELS[id]}
                  onClick={() => onTogglePanel(id)}
                  className={
                    visibility[id] ? UI_TOKENS.button.toggleChipActive : UI_TOKENS.button.toggleChip
                  }
                >
                  <CheckIcon className={'h-3 w-3 shrink-0 ' + (visibility[id] ? 'opacity-100' : 'opacity-0')} />
                  <span className="min-w-0 truncate">{HUD_PANEL_SHORT_LABELS[id]}</span>
                  {id === 'film' && <kbd className={UI_TOKENS.kbd + ' ml-auto'}>V</kbd>}
                </button>
              ))}
            </div>

            <div
              role="group"
              aria-label="HUD opacity"
              className={UI_TOKENS.button.segmentedGroup + ' mt-1.5 w-full'}
            >
              {HUD_OPACITY_LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  aria-pressed={opacity === level}
                  onClick={() => onSetOpacity(level)}
                  className={
                    (opacity === level
                      ? UI_TOKENS.button.segmentedItemActive
                      : UI_TOKENS.button.segmentedItem) + ' flex-1 justify-center font-mono'
                  }
                >
                  {Math.round(level * 100)}%
                </button>
              ))}
            </div>
          </section>

          <section className={UI_TOKENS.layout.popoverSection + ' border-t border-border-subtle'}>
            <h2 className={UI_TOKENS.layout.popoverLabel}>3D look</h2>
            <ChoiceRow
              label="Stage"
              value={stageLook}
              options={STAGE_LOOKS}
              labels={STAGE_LOOK_LABELS}
              onChange={onSetStageLook}
            />
            <ChoiceRow
              label="Figures"
              value={figureLook}
              options={FIGURE_LOOKS}
              labels={FIGURE_LOOK_LABELS}
              onChange={onSetFigureLook}
            />
          </section>

          <div className="mt-1 flex items-center gap-2 border-t border-border-subtle px-2.5 pb-1 pt-2">
            <div className="min-w-0 flex-1 font-mono text-[10px] leading-tight text-text-faint">
              <div className="truncate">{status.clock}</div>
              <div className="truncate">{status.activity}</div>
            </div>
            <button
              type="button"
              onClick={() => {
                onResetHud();
                setOpen(false);
              }}
              title="Reset panel positions, panel choice and opacity"
              className={UI_TOKENS.button.headerAction}
            >
              Reset HUD
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
