import { useCallback, useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { usePlayheadLoop } from '../hooks/usePlayheadLoop';
import type { MediaClockDriver } from '../media/mediaTypes';
import { TransportBar } from './TransportBar';
import { UI_TOKENS } from './tokens';

export interface TransportStripProps {
  driverRef: React.RefObject<MediaClockDriver | null>;
  isPlaying: boolean;
  playbackRate: number;
  /** ~10Hz snapshot timestamp; positions the scrub fill while paused. */
  timestampSec: number;
  durationSec: number;
  onTogglePlay: () => void;
  onStepFrames: (frames: number) => void;
  onSetPlaybackRate: (rate: number) => void;
  onSeek: (targetSec: number) => void;
}

/**
 * The Film & Diorama view's own transport, docked bottom-centre over the diorama
 * because the Timeline window that normally carries the controls is hidden there.
 *
 * The scrub fill is placed imperatively from the shared clock at 60fps while
 * playing and from the ~10Hz snapshot while paused, exactly like the timeline
 * needle: the strip never keeps time of its own.
 */
export function TransportStrip({
  driverRef,
  isPlaying,
  playbackRate,
  timestampSec,
  durationSec,
  onTogglePlay,
  onStepFrames,
  onSetPlaybackRate,
  onSeek,
}: TransportStripProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const fillRef = useRef<HTMLDivElement | null>(null);
  const scrubbingRef = useRef(false);

  const placeFill = useCallback(
    (timeSec: number) => {
      const fill = fillRef.current;
      if (!fill) return;
      const fraction = durationSec > 0 ? Math.max(0, Math.min(1, timeSec / durationSec)) : 0;
      fill.style.transform = 'scaleX(' + fraction + ')';
    },
    [durationSec],
  );

  usePlayheadLoop(driverRef, isPlaying, placeFill);

  useEffect(() => {
    if (!isPlaying) placeFill(timestampSec);
  }, [isPlaying, timestampSec, placeFill]);

  const seekFromPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    if (rect.width <= 0) return;
    const fraction = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    onSeek(fraction * durationSec);
  };

  const beginScrub = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    scrubbingRef.current = true;
    seekFromPointer(event);
  };

  const moveScrub = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!scrubbingRef.current) return;
    seekFromPointer(event);
  };

  const endScrub = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!scrubbingRef.current) return;
    scrubbingRef.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <div className={
      'pointer-events-none absolute bottom-4 left-1/2 flex ' +
      UI_TOKENS.size.transportStrip +
      ' -translate-x-1/2 justify-center'
    }>
      <div
        data-transport-strip="true"
        className="obs-hud-panel pointer-events-auto flex w-full flex-col gap-1 rounded-xl border border-border-main px-3 py-2"
      >
        <TransportBar
          isPlaying={isPlaying}
          playbackRate={playbackRate}
          timestampSec={timestampSec}
          durationSec={durationSec}
          onTogglePlay={onTogglePlay}
          onStepFrames={onStepFrames}
          onSetPlaybackRate={onSetPlaybackRate}
        />

        <div
          ref={trackRef}
          data-transport-track="true"
          title="Seek"
          onPointerDown={beginScrub}
          onPointerMove={moveScrub}
          onPointerUp={endScrub}
          onPointerCancel={endScrub}
          className="flex h-4 w-full cursor-pointer touch-none items-center"
        >
          <span className="relative h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
            <span ref={fillRef} className="absolute inset-0 origin-left bg-text-main" />
          </span>
        </div>
      </div>
    </div>
  );
}
