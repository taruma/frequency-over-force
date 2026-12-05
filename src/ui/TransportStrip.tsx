import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { usePlayheadLoop } from '../hooks/usePlayheadLoop';
import type { MediaClockDriver } from '../media/mediaTypes';
import { formatTimecode } from './format';
import {
  ChevronDownIcon,
  ChevronUpIcon,
  PauseIcon,
  PlayIcon,
  ReplayIcon,
  VolumeIcon,
  VolumeMutedIcon,
} from './icons';
import { UI_TOKENS } from './tokens';
import { usePopover } from './usePopover';

const PLAYBACK_RATES: readonly number[] = [0.5, 1, 1.5];

export interface TransportStripProps {
  driverRef: React.RefObject<MediaClockDriver | null>;
  isPlaying: boolean;
  playbackRate: number;
  isMuted: boolean;
  /** ~10Hz snapshot timestamp; positions the scrub fill while paused. */
  timestampSec: number;
  durationSec: number;
  onTogglePlay: () => void;
  /** Jumps back to the start and plays. */
  onReplay: () => void;
  onToggleMute: () => void;
  onSetPlaybackRate: (rate: number) => void;
  onSeek: (targetSec: number) => void;
  /** Controlled compact state; omitted, the strip keeps its own. */
  compact?: boolean;
  onCompactChange?: (compact: boolean) => void;
  /** The view row, docked above the panel's top-left corner while it is expanded. */
  viewSlot?: ReactNode;
}

/**
 * The Film & Diorama view's own transport, docked bottom-centre over the diorama
 * because the Timeline window that normally carries the controls is hidden there.
 *
 * It is deliberately small: play/pause, replay, speed, mute and the timecode over one
 * scrub track, plus a control that collapses the panel to that scrub track alone.
 * Frame stepping stays in the Details view's Timeline header and on the [ / ] keys.
 *
 * The scrub fill is placed imperatively from the shared clock at 60fps while
 * playing and from the ~10Hz snapshot while paused, exactly like the timeline
 * needle: the strip never keeps time of its own.
 */
export function TransportStrip({
  driverRef,
  isPlaying,
  playbackRate,
  isMuted,
  timestampSec,
  durationSec,
  onTogglePlay,
  onReplay,
  onToggleMute,
  onSetPlaybackRate,
  onSeek,
  compact: compactProp,
  onCompactChange,
  viewSlot,
}: TransportStripProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const fillRef = useRef<HTMLDivElement | null>(null);
  const thumbRef = useRef<HTMLSpanElement | null>(null);
  const scrubbingRef = useRef(false);
  const speed = usePopover();
  const [ownCompact, setOwnCompact] = useState(false);
  const compact = compactProp ?? ownCompact;
  const setCompact = (next: boolean) => {
    setOwnCompact(next);
    onCompactChange?.(next);
  };

  const placeFill = useCallback(
    (timeSec: number) => {
      const fraction = durationSec > 0 ? Math.max(0, Math.min(1, timeSec / durationSec)) : 0;
      const fill = fillRef.current;
      if (fill) fill.style.transform = 'scaleX(' + fraction + ')';
      // The dot rides a full-width wrapper, so a percentage translate is a fraction of the track.
      const thumb = thumbRef.current;
      if (thumb) thumb.style.transform = 'translateX(' + fraction * 100 + '%)';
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
    <div
      className={
        'pointer-events-none absolute bottom-4 left-1/2 flex flex-col items-start gap-1 ' +
        UI_TOKENS.size.transportStrip +
        ' -translate-x-1/2'
      }
    >
      {/* The view row sits above the panel's top-left corner, and leaves when it collapses. */}
      {!compact && viewSlot && <div className="pointer-events-auto">{viewSlot}</div>}

      <div
        data-transport-strip="true"
        data-compact={compact ? 'true' : 'false'}
        className={
          'obs-hud-panel pointer-events-auto flex w-full flex-col gap-1 rounded-xl border border-border-main ' +
          // Compacted, the panel is one slim line: the scrubber and the control that reopens it.
          (compact ? 'px-3 py-1' : 'px-3 py-2')
        }
      >
        {!compact && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              title="Play / Pause (Space)"
              className={UI_TOKENS.button.primary + ' inline-flex items-center gap-1.5'}
            >
              {isPlaying ? (
                <PauseIcon className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <PlayIcon className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>

            <button
              type="button"
              onClick={onReplay}
              aria-label="Replay from the start"
              title="Replay from the start"
              className={UI_TOKENS.button.iconPill}
            >
              <ReplayIcon className="h-3.5 w-3.5" />
            </button>

            <div ref={speed.rootRef} {...speed.rootProps} className="relative">
              <button
                ref={speed.triggerRef}
                type="button"
                aria-haspopup="dialog"
                aria-expanded={speed.open}
                aria-controls={speed.open ? speed.id : undefined}
                onClick={speed.toggle}
                aria-label="Playback speed"
                title="Playback speed"
                className={
                  (speed.open ? UI_TOKENS.button.labeledPillActive : UI_TOKENS.button.labeledPill) +
                  // One width for every rate, so nothing in the row shifts when the rate changes.
                  ' min-w-20'
                }
              >
                <span>{playbackRate}×</span>
                <ChevronDownIcon className="h-3 w-3 shrink-0" />
              </button>

              {speed.open && (
                <div
                  id={speed.id}
                  role="dialog"
                  aria-label="Playback speed"
                  className={UI_TOKENS.layout.transportPopover}
                >
                  <h2 className={UI_TOKENS.layout.popoverLabel}>Speed</h2>
                  <div role="group" aria-label="Playback rate" className="flex flex-col gap-0.5">
                    {PLAYBACK_RATES.map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        aria-pressed={playbackRate === rate}
                        onClick={() => {
                          onSetPlaybackRate(rate);
                          speed.close();
                        }}
                        className={
                          playbackRate === rate
                            ? UI_TOKENS.button.segmentedItemActive + ' justify-between font-mono'
                            : UI_TOKENS.button.segmentedItem + ' justify-between font-mono'
                        }
                      >
                        {rate}×
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onToggleMute}
              aria-pressed={isMuted}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
              title={isMuted ? 'Unmute' : 'Mute'}
              className={isMuted ? UI_TOKENS.button.iconPillActive : UI_TOKENS.button.iconPill}
            >
              {isMuted ? (
                <VolumeMutedIcon className="h-3.5 w-3.5" />
              ) : (
                <VolumeIcon className="h-3.5 w-3.5" />
              )}
            </button>

            <div className="ml-auto flex items-baseline gap-1.5 pl-1 font-mono tabular-nums">
              <span className="text-sm font-semibold text-text-main">
                {formatTimecode(timestampSec)}
              </span>
              <span className="text-normal text-text-faint">/ {formatTimecode(durationSec)}</span>
            </div>

            <button
              type="button"
              onClick={() => setCompact(true)}
              aria-label="Compact to the scrubber"
              title="Compact to the scrubber"
              className={UI_TOKENS.button.iconPill}
            >
              <ChevronDownIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-2">
          <div
            ref={trackRef}
            data-transport-track="true"
            title="Seek"
            onPointerDown={beginScrub}
            onPointerMove={moveScrub}
            onPointerUp={endScrub}
            onPointerCancel={endScrub}
            className="relative flex h-4 min-w-0 flex-1 cursor-pointer touch-none items-center"
          >
            <span className="relative h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
              <span ref={fillRef} className="absolute inset-0 origin-left bg-text-main" />
            </span>
            {/* The playhead dot: it never takes a click, so the whole track stays seekable. */}
            <span
              ref={thumbRef}
              data-transport-thumb="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-full will-change-transform"
            >
              <span className="absolute left-0 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-text-main" />
            </span>
          </div>

          {compact && (
            <button
              type="button"
              onClick={() => setCompact(false)}
              aria-label="Show the playback controls"
              title="Show the playback controls"
              className={UI_TOKENS.button.headerIcon}
            >
              <ChevronUpIcon className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
