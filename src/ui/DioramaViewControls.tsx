import type { CameraViewMode } from '../core/stage';
import { CameraIcon, OrbitIcon, ReplayIcon, RouteIcon } from './icons';
import { UI_TOKENS } from './tokens';

const CAMERA_MODES: ReadonlyArray<{
  mode: CameraViewMode;
  /** One word, so the row stays short. */
  label: string;
  /** The full name, for the tooltip. */
  title: string;
  shortcut: string;
  Icon: typeof RouteIcon;
}> = [
  { mode: 'scripted', label: 'Scripted', title: 'Scripted camera', shortcut: '1', Icon: RouteIcon },
  { mode: 'free', label: 'Orbit', title: 'Free Orbit', shortcut: '2', Icon: OrbitIcon },
  { mode: 'stage-pov', label: 'Stage', title: 'Stage POV', shortcut: '3', Icon: CameraIcon },
];

export interface DioramaViewControlsProps {
  cameraMode: CameraViewMode;
  onSetCameraMode: (mode: CameraViewMode) => void;
  /** Cuts the camera to the fixed front view, in Free Orbit. */
  onResetView: () => void;
}

/**
 * The view row: Reset view, then the camera view switch — three mutually exclusive
 * modes with single-key shortcuts, so a pressed-button group rather than a tablist,
 * since there is no tab panel for these buttons to own.
 *
 * It is one compact horizontal line of single words at the smallest type step, and it
 * carries no position of its own: the play panel it belongs to docks it above its own
 * top-left corner and hides it when that panel collapses.
 */
export function DioramaViewControls({
  cameraMode,
  onSetCameraMode,
  onResetView,
}: DioramaViewControlsProps) {
  return (
    <div
      data-view-controls="true"
      className="flex items-center gap-0.5 rounded-xl border border-border-control bg-surface-muted p-0.5 shadow-raised"
    >
      <button
        type="button"
        onClick={onResetView}
        title="Reset view — the front view in Free Orbit (R)"
        className={UI_TOKENS.button.segmentedItemMini}
      >
        <ReplayIcon className="h-3 w-3 shrink-0 text-text-faint" />
        <span>Reset</span>
        <kbd className={UI_TOKENS.kbd}>R</kbd>
      </button>

      <span aria-hidden="true" className="mx-0.5 h-3.5 w-px bg-border-main" />

      <div role="group" aria-label="Camera view" className="flex items-center gap-0.5">
        {CAMERA_MODES.map(({ mode, label, title, shortcut, Icon }) => {
          const active = cameraMode === mode;
          return (
            <button
              key={mode}
              type="button"
              aria-pressed={active}
              title={title + ' (' + shortcut + ')'}
              onClick={() => onSetCameraMode(mode)}
              className={
                active
                  ? UI_TOKENS.button.segmentedItemMiniActive
                  : UI_TOKENS.button.segmentedItemMini
              }
            >
              <Icon
                className={'h-3 w-3 shrink-0 ' + (active ? 'text-text-main' : 'text-text-faint')}
              />
              <span>{label}</span>
              <kbd className={UI_TOKENS.kbd}>{shortcut}</kbd>
            </button>
          );
        })}
      </div>
    </div>
  );
}
