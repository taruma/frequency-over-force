import type { CameraViewMode } from '../core/stage';
import { CameraIcon, OrbitIcon, ReplayIcon, RouteIcon } from './icons';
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

export interface DioramaViewControlsProps {
  cameraMode: CameraViewMode;
  onSetCameraMode: (mode: CameraViewMode) => void;
  /** Cuts the camera to the fixed home overview, in Free Orbit. */
  onResetView: () => void;
}

/**
 * The diorama's own view controls, stacked in its bottom-right corner: the camera
 * view switch — three mutually exclusive modes with single-key shortcuts, so a
 * pressed-button group rather than a tablist, since there is no tab panel for
 * these buttons to own — and Reset view merged into the same stack.
 *
 * The stack belongs to the stage, not the HUD: no panel setting hides it, and the
 * HUD windows float above it as they do above the rest of the diorama.
 */
export function DioramaViewControls({
  cameraMode,
  onSetCameraMode,
  onResetView,
}: DioramaViewControlsProps) {
  return (
    <div className="absolute bottom-4 right-4 flex flex-col items-stretch gap-0.5 rounded-xl border border-border-main bg-surface-muted p-0.5 shadow-2xs">
      <div role="group" aria-label="Camera view" className="flex flex-col items-stretch gap-0.5">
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
              <Icon
                className={'h-3.5 w-3.5 shrink-0 ' + (active ? 'text-text-main' : 'text-text-faint')}
              />
              <span>{label}</span>
              <kbd className={UI_TOKENS.kbd + ' ml-auto'}>{shortcut}</kbd>
            </button>
          );
        })}
      </div>

      <span aria-hidden="true" className="mx-1 my-0.5 h-px bg-border-main" />

      <button
        type="button"
        onClick={onResetView}
        title="Reset to the home overview in Free Orbit"
        className={UI_TOKENS.button.segmentedItem}
      >
        <ReplayIcon className="h-3.5 w-3.5 shrink-0 text-text-faint" />
        <span>Reset view</span>
      </button>
    </div>
  );
}
