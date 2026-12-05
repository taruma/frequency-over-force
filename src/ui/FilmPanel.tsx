import type { MediaPlayerError } from '../media/mediaTypes';
import { HudPanel } from './HudPanel';
import { FilmIcon } from './icons';
import { UI_TOKENS } from './tokens';
import {
  FILM_MIN_W,
  filmHeightFor,
  resizeFilmRect,
  type HudBounds,
  type HudRect,
} from './hudLayout';

export interface FilmPanelProps {
  /** Stable callback ref for the persistent host the YouTube player mounts into once. */
  onContainer: (el: HTMLDivElement | null) => void;
  rect: HudRect;
  bounds: HudBounds;
  hidden: boolean;
  onCommit: (next: HudRect) => void;
  /** The chrome every window shares: the shared opacity slider, reset and hide. */
  opacity: number;
  onOpacityChange: (percent: number) => void;
  onReset: () => void;
  onClose: () => void;
  /** Player-side failure shown over the picture; the host underneath stays mounted. */
  error: MediaPlayerError | null;
  onDismissError?: () => void;
}

/**
 * Always-floating reference film window: draggable by its title bar and resizable from
 * all four corners, with the picture held at 16:9. It is a pure DOM window over the
 * stage, so the YouTube iframe is never unmounted and the canvas never resizes.
 *
 * The window carries no transport of its own: the camera views and replay live with the
 * play panel, so the header holds only the shared opacity slider, reset and hide controls.
 */
export function FilmPanel({
  onContainer,
  rect,
  bounds,
  hidden,
  onCommit,
  opacity,
  onOpacityChange,
  onReset,
  onClose,
  error,
  onDismissError,
}: FilmPanelProps) {
  return (
    <HudPanel
      panelId="film"
      rect={rect}
      bounds={bounds}
      minWidth={FILM_MIN_W}
      minHeight={filmHeightFor(FILM_MIN_W)}
      hidden={hidden}
      resizable
      resize={(origin, handle, dx, _dy, bounds) => resizeFilmRect(origin, handle, dx, bounds)}
      onCommit={onCommit}
      className="z-30"
      bodyClassName="bg-black"
      icon={<FilmIcon className="h-3.5 w-3.5" />}
      title="Reference film"
      opacity={opacity}
      onOpacityChange={onOpacityChange}
      onReset={onReset}
      onClose={onClose}
    >
      <div className="relative h-full w-full">
        <div ref={onContainer} className="h-full w-full" title="Reference film" />
        {error && (
          <div
            role="alert"
            className={
              'absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/85 px-4 text-center ' +
              UI_TOKENS.motion.enterFade
            }
          >
            <span className="font-mono text-mini font-semibold uppercase tracking-label text-white/70">
              Player error {error.code}
            </span>
            <p className={UI_TOKENS.size.copyMax + ' text-normal leading-relaxed text-white/90'}>
              {error.message}
            </p>
            {onDismissError && (
              <button type="button" onClick={onDismissError} className={UI_TOKENS.button.miniPill}>
                Dismiss
              </button>
            )}
          </div>
        )}
      </div>
    </HudPanel>
  );
}
