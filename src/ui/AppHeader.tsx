import type { CameraViewMode, ShotCue } from '../core/stage';
import type { MediaPlayerError } from '../media/mediaTypes';
import { CameraIcon, OrbitIcon, RouteIcon } from './icons';
import { SettingsMenu, type SettingsMenuProps } from './SettingsMenu';
import { splitShotLabel } from './shotLabel';
import { UI_TOKENS } from './tokens';

const CAMERA_MODES: ReadonlyArray<{
  mode: CameraViewMode;
  label: string;
  shortcut: string;
  Icon: typeof RouteIcon;
}> = [
  { mode: 'scripted', label: 'Scripted', shortcut: '1', Icon: RouteIcon },
  { mode: 'free', label: 'Free Orbit', shortcut: '2', Icon: OrbitIcon },
  { mode: 'stage-pov', label: 'Stage POV', shortcut: '3', Icon: CameraIcon },
];

export interface AppHeaderProps {
  /** Coverage shot active at the current timestamp, or null before the first shot. */
  shot: ShotCue | null;
  shotCount: number;
  cameraMode: CameraViewMode;
  onSetCameraMode: (mode: CameraViewMode) => void;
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
 * Camera view switch. Three mutually exclusive modes with single-key shortcuts,
 * so it is a pressed-button group rather than a tablist: there is no tab panel
 * for these buttons to own.
 */
function CameraViewSwitch({
  cameraMode,
  onSetCameraMode,
}: {
  cameraMode: CameraViewMode;
  onSetCameraMode: (mode: CameraViewMode) => void;
}) {
  return (
    <div role="group" aria-label="Camera view" className={UI_TOKENS.button.segmentedGroup}>
      {CAMERA_MODES.map(({ mode, label, shortcut, Icon }) => {
        const active = cameraMode === mode;
        return (
          <button
            key={mode}
            type="button"
            aria-pressed={active}
            title={label + ' (' + shortcut + ')'}
            onClick={() => onSetCameraMode(mode)}
            className={
              active ? UI_TOKENS.button.segmentedItemActive : UI_TOKENS.button.segmentedItem
            }
          >
            <Icon className={'h-3.5 w-3.5 shrink-0 ' + (active ? 'text-text-main' : 'text-text-faint')} />
            <span>{label}</span>
            <kbd className={UI_TOKENS.kbd + ' hidden xl:inline-flex'}>{shortcut}</kbd>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Application bar in three zones: identity on the left, the detached shot
 * readout in the middle, and the controls on the right — a camera view switch
 * plus the single settings button.
 */
export function AppHeader({
  shot,
  shotCount,
  cameraMode,
  onSetCameraMode,
  playerError,
  settings,
}: AppHeaderProps) {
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
        <CameraViewSwitch cameraMode={cameraMode} onSetCameraMode={onSetCameraMode} />
        <SettingsMenu {...settings} />
      </div>
    </header>
  );
}
