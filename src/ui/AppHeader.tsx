import type { ShotCue } from '../core/stage';
import type { MediaPlayerError } from '../media/mediaTypes';
import { SettingsMenu, type SettingsMenuProps } from './SettingsMenu';
import { splitShotLabel } from './shotLabel';
import { UI_TOKENS } from './tokens';

export interface AppHeaderProps {
  /** Coverage shot active at the current timestamp, or null before the first shot. */
  shot: ShotCue | null;
  shotCount: number;
  /** Player failure surfaced next to the title; the film window shows the detail. */
  playerError: MediaPlayerError | null;
  settings: SettingsMenuProps;
}

const pad2 = (value: number): string => String(value).padStart(2, '0');

/**
 * Detached active-shot island: which of the score's coverage shots is on screen,
 * as `SHOT 02/16 · OTS · Mark — Spikes`. The framing type is lifted from the
 * shot label, so the readout never invents vocabulary the score does not use.
 */
function ShotReadout({ shot, shotCount }: { shot: ShotCue | null; shotCount: number }) {
  const parts = shot ? splitShotLabel(shot.label) : null;
  return (
    <div
      data-shot={shot?.id ?? ''}
      title={shot ? shot.label + ': ' + shot.description : 'No active shot'}
      className={UI_TOKENS.layout.shotReadout}
    >
      <span className="shrink-0 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] tabular-nums text-text-faint">
        {shot ? 'Shot ' + pad2(shot.shotNumber) + '/' + pad2(shotCount) : 'No shot'}
      </span>
      <span aria-hidden="true" className="h-3.5 w-px shrink-0 bg-border-main" />
      {parts ? (
        <>
          <span className="shrink-0 font-mono text-[10.5px] font-bold uppercase tracking-[0.08em] text-text-main">
            {parts.type}
          </span>
          {parts.subject && (
            <span className="min-w-0 truncate text-xs text-text-muted">{parts.subject}</span>
          )}
        </>
      ) : (
        <span className="min-w-0 truncate text-xs text-text-muted">No active shot</span>
      )}
    </div>
  );
}

/**
 * Application bar in three zones: identity on the left, the detached shot
 * readout in the middle, and the single settings button on the right. The camera
 * view switch is not here: it belongs to the diorama's own controls.
 */
export function AppHeader({ shot, shotCount, playerError, settings }: AppHeaderProps) {
  return (
    <header className={UI_TOKENS.layout.appHeader}>
      <div className="flex min-w-0 items-center gap-2">
        <span
          aria-hidden="true"
          className="inline-flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-xl border border-border-main bg-surface-subtle font-mono text-[11px] font-bold tracking-tight text-text-main shadow-2xs"
        >
          FoF
        </span>
        <div className="flex min-w-0 flex-col leading-tight">
          <span className="truncate font-serif text-sm font-bold tracking-tight text-text-main">
            Frequency Over Force
          </span>
          <span className="truncate text-[9.5px] font-semibold uppercase tracking-[0.18em] text-text-faint">
            Playback Observatory
          </span>
        </div>
        {playerError && (
          <span
            role="status"
            className={UI_TOKENS.chip.mono + ' shrink-0 border-danger-border bg-danger-bg text-danger'}
          >
            player error {playerError.code}
          </span>
        )}
      </div>

      <ShotReadout shot={shot} shotCount={shotCount} />

      <div className="flex min-w-0 items-center justify-end gap-1.5">
        <SettingsMenu {...settings} />
      </div>
    </header>
  );
}
