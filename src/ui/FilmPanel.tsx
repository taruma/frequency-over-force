import type { MediaPlayerError } from '../media/mediaTypes';
import { HudPanel } from './HudPanel';
import { CameraIcon, CloseIcon, FilmIcon, ReplayIcon, RouteIcon } from './icons';
import {
  FILM_MAX_W,
  FILM_MIN_W,
  FILM_TITLE_H,
  clamp,
  filmHeightFor,
  type HudBounds,
  type HudRect,
} from './hudLayout';
import { UI_TOKENS } from './tokens';

export interface FilmPanelProps {
  /** Stable callback ref for the persistent host the YouTube player mounts into once. */
  onContainer: (el: HTMLDivElement | null) => void;
  rect: HudRect;
  bounds: HudBounds;
  hidden: boolean;
  onCommit: (next: HudRect) => void;
  /** True while the stage camera is active, so the toggle can offer the way back. */
  isStagePov: boolean;
  /** Switches between the scripted camera and the stage camera. */
  onCompare: () => void;
  /** Jumps back to the start and plays. */
  onReplay: () => void;
  onHide: () => void;
  /** Player-side failure shown over the picture; the host underneath stays mounted. */
  error: MediaPlayerError | null;
  onDismissError?: () => void;
}

/** Corner resize keeps the picture at 16:9 plus the fixed title bar. */
function resizeFilm(origin: HudRect, dx: number, _dy: number, bounds: HudBounds): HudRect {
  const maxW = Math.min(FILM_MAX_W, bounds.w - 32);
  let w = clamp(origin.w + dx, FILM_MIN_W, Math.max(FILM_MIN_W, maxW));
  let h = filmHeightFor(w);
  const maxH = Math.max(filmHeightFor(FILM_MIN_W), bounds.h - 32);
  if (h > maxH) {
    h = maxH;
    w = clamp(Math.round(((h - FILM_TITLE_H) * 16) / 9), FILM_MIN_W, Math.max(FILM_MIN_W, maxW));
  }
  return { ...origin, w, h };
}

/**
 * Always-floating reference film window: draggable by its title bar, resizable
 * from the bottom-right corner. It is a pure DOM window over the stage, so the
 * YouTube iframe is never unmounted and the canvas never resizes.
 */
export function FilmPanel({
  onContainer,
  rect,
  bounds,
  hidden,
  onCommit,
  isStagePov,
  onCompare,
  onReplay,
  onHide,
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
      resize={resizeFilm}
      onCommit={onCommit}
      className="z-30"
      bodyClassName="bg-black"
      title={
        <>
          <FilmIcon className="h-3 w-3 shrink-0 text-text-faint" />
          <span className={UI_TOKENS.layout.sectionTitleMini}>Reference film</span>
        </>
      }
      actions={
        <>
          <button
            type="button"
            onClick={onCompare}
            title={isStagePov ? 'Back to the scripted camera' : 'Switch to the stage camera'}
            aria-label={isStagePov ? 'Back to the scripted camera' : 'Switch to the stage camera'}
            className={UI_TOKENS.button.headerAction}
          >
            {isStagePov ? <RouteIcon className="h-3 w-3" /> : <CameraIcon className="h-3 w-3" />}
            <span className="hidden @min-[360px]:inline">
              {isStagePov ? 'Scripted' : 'Stage POV'}
            </span>
          </button>
          <button
            type="button"
            onClick={onReplay}
            title="Replay from the start"
            aria-label="Replay from the start"
            className={UI_TOKENS.button.headerAction}
          >
            <ReplayIcon className="h-3 w-3" />
            <span className="hidden @min-[360px]:inline">Replay</span>
          </button>
          <button
            type="button"
            onClick={onHide}
            aria-label="Hide reference film"
            title="Hide film (V)"
            className={UI_TOKENS.button.headerIcon}
          >
            <CloseIcon className="h-3 w-3" />
          </button>
        </>
      }
    >
      <div className="relative h-full w-full">
        <div ref={onContainer} className="h-full w-full" title="Reference film" />
        {error && (
          <div
            role="alert"
            className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/85 px-4 text-center"
          >
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-white/70">
              Player error {error.code}
            </span>
            <p className="max-w-[260px] text-[11px] leading-relaxed text-white/90">{error.message}</p>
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
