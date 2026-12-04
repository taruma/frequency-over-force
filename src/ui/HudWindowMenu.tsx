import { HUD_PANEL_OPACITY_LEVELS } from './hudPanelSettings';
import { CloseIcon, SettingsIcon } from './icons';
import { UI_TOKENS } from './tokens';
import { usePopover } from './usePopover';

/** The chrome every HUD window shares, independent of what the window shows. */
export interface HudWindowControls {
  /** Window name, used in the control labels. */
  label: string;
  /** This window's own opacity; the master HUD opacity multiplies with it. */
  opacity: number;
  onSetOpacity: (value: number) => void;
  /** Puts this window back at its default position and size. */
  onReset: () => void;
  /** Hides this window; it stays mounted and comes back from the header settings. */
  onClose: () => void;
}

/**
 * Settings and close for one HUD window. `HudPanel` renders it in every window's
 * title bar, so no window implements its own chrome.
 *
 * The popover opens inside the window (the window clips its own overflow), so it is
 * kept short enough to fit the smallest window height.
 */
export function HudWindowMenu({ label, opacity, onSetOpacity, onReset, onClose }: HudWindowControls) {
  const popover = usePopover();
  const settingsLabel = label + ' settings';

  return (
    <div ref={popover.rootRef} {...popover.rootProps} className="relative flex items-center gap-1">
      <button
        ref={popover.triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={popover.open}
        aria-controls={popover.open ? popover.id : undefined}
        onClick={popover.toggle}
        title={settingsLabel}
        aria-label={settingsLabel}
        className={
          popover.open ? UI_TOKENS.button.headerIconActive : UI_TOKENS.button.headerIcon
        }
      >
        <SettingsIcon className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        onClick={onClose}
        title={'Hide ' + label}
        aria-label={'Hide ' + label}
        className={UI_TOKENS.button.headerIcon}
      >
        <CloseIcon className="h-3.5 w-3.5" />
      </button>

      {popover.open && (
        <div
          id={popover.id}
          role="dialog"
          aria-label={settingsLabel}
          className={UI_TOKENS.layout.windowPopover}
        >
          <h2 className={UI_TOKENS.layout.popoverLabel}>Opacity</h2>
          <div
            role="group"
            aria-label={label + ' opacity'}
            className={UI_TOKENS.button.segmentedGroup + ' w-full'}
          >
            {HUD_PANEL_OPACITY_LEVELS.map((level) => (
              <button
                key={level}
                type="button"
                aria-pressed={opacity === level}
                onClick={() => onSetOpacity(level)}
                className={
                  (opacity === level
                    ? UI_TOKENS.button.segmentedItemActive
                    : UI_TOKENS.button.segmentedItem) + ' flex-1 justify-center px-1 font-mono'
                }
              >
                {Math.round(level * 100)}%
              </button>
            ))}
          </div>

          <div className="mt-1.5 border-t border-border-subtle pt-1">
            <button
              type="button"
              onClick={() => {
                onReset();
                popover.close();
              }}
              className={UI_TOKENS.button.menuAction}
            >
              Reset window
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
