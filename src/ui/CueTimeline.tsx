import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { BoundCue, CueType, FofDataset } from '../core/dataset';
import type { MediaClockDriver } from '../media/mediaTypes';
import { usePlayheadLoop } from '../hooks/usePlayheadLoop';
import { UI_TOKENS } from './tokens';

const TRACKS: ReadonlyArray<{ type: CueType; label: string }> = [
  { type: 'shot', label: 'Shot' },
  { type: 'action', label: 'Action' },
  { type: 'audio', label: 'Audio' },
  { type: 'dialogue', label: 'Dialogue' },
  { type: 'environment', label: 'Environ' },
];

const TICK_SECONDS = 10;

/**
 * One 1.5rem lane at the panel's minimum height; a taller window stretches the lanes
 * evenly, so resizing the timeline uses the height it is given.
 */
const ROW_CLASS = 'relative min-h-6 flex-1 border-b border-border-subtle';

export interface CueTimelineProps {
  dataset: FofDataset;
  driverRef: React.RefObject<MediaClockDriver | null>;
  isPlaying: boolean;
  /** ~10Hz snapshot timestamp; positions the playhead while paused. */
  timestampSec: number;
  activeCueIds: ReadonlySet<string>;
  highlightCueIds?: ReadonlySet<string>;
  onSeek: (targetSec: number) => void;
  /** Transport controls rendered in the timeline header. */
  headerSlot?: React.ReactNode;
}

export function CueTimeline({
  dataset,
  driverRef,
  isPlaying,
  timestampSec,
  activeCueIds,
  highlightCueIds,
  onSeek,
  headerSlot,
}: CueTimelineProps) {
  const duration = dataset.film.durationSec;
  const needleRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const placeNeedle = useCallback(
    (timeSec: number) => {
      const needle = needleRef.current;
      if (!needle) return;
      const pct = Math.max(0, Math.min(100, (timeSec / duration) * 100));
      needle.style.transform = 'translateX(' + pct + '%)';
    },
    [duration],
  );

  // Imperative needle while playing; snapshot-driven while paused.
  usePlayheadLoop(driverRef, isPlaying, placeNeedle);

  useEffect(() => {
    if (!isPlaying) placeNeedle(timestampSec);
  }, [isPlaying, timestampSec, placeNeedle]);

  // Pre-bucketed once so the ~10Hz snapshot path never re-filters the cue list.
  const cuesByType = useMemo(() => {
    const buckets = new Map<CueType, BoundCue[]>();
    for (const track of TRACKS) buckets.set(track.type, []);
    for (const cue of dataset.cues) buckets.get(cue.type)?.push(cue);
    return buckets;
  }, [dataset.cues]);

  const activeShotId = useMemo(
    () =>
      dataset.shots.find(
        (shot) => timestampSec >= shot.startSec && timestampSec < shot.endSec,
      )?.id ?? null,
    [dataset.shots, timestampSec],
  );

  const handleTrackClick = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      const track = trackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      if (rect.width <= 0) return;
      const fraction = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
      onSeek(fraction * duration);
    },
    [duration, onSeek],
  );

  const ticks: number[] = [];
  for (let t = 0; t <= duration; t += TICK_SECONDS) ticks.push(t);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-10 shrink-0 items-center justify-between gap-3 border-b border-border-main px-3">
        {headerSlot}
        <div className="hidden items-center gap-1.5 md:flex">
          <span className={UI_TOKENS.chip.mono}>{dataset.stats.cueCount} cues</span>
          <span className={UI_TOKENS.chip.mono}>{dataset.shots.length} shots</span>
          <span className={UI_TOKENS.chip.mono}>{duration}s</span>
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        <div className="flex w-24 shrink-0 flex-col border-r border-border-subtle">
          <div className="flex h-6 shrink-0 items-center border-b border-border-subtle px-2.5 text-mini font-semibold uppercase tracking-lane text-text-faint">
            Shots
          </div>
          {TRACKS.map((track) => (
            <div
              key={track.type}
              className="flex min-h-6 flex-1 items-center gap-1.5 border-b border-border-subtle px-2.5 text-normal text-text-muted"
            >
              <span
                aria-hidden="true"
                className={'obs-cue-dot obs-cue-' + track.type + ' h-1.5 w-1.5 shrink-0 rounded-full'}
              />
              {track.label}
            </div>
          ))}
          <div className="h-4 shrink-0" />
        </div>

        <div
          ref={trackRef}
          onClick={handleTrackClick}
          data-timeline-track="true"
          className="relative flex min-w-0 flex-1 cursor-pointer select-none flex-col"
        >
          <div className={ROW_CLASS}>
            {dataset.shots.map((shot) => (
              <div
                key={shot.id}
                data-shot-band={shot.id}
                data-active={shot.id === activeShotId}
                title={shot.id + ' · ' + shot.label}
                style={{
                  left: (shot.startSec / duration) * 100 + '%',
                  width: ((shot.endSec - shot.startSec) / duration) * 100 + '%',
                }}
                className="obs-shot-band absolute inset-y-1 overflow-hidden rounded-sm border border-border-control bg-surface-muted px-1 font-mono text-micro leading-4 text-text-muted"
              >
                {shot.id.replace('shot-', '')}
              </div>
            ))}
          </div>

          {TRACKS.map((track) => (
            <div key={track.type} className={ROW_CLASS}>
              {(cuesByType.get(track.type) ?? []).map((cue) => (
                <button
                  key={cue.id}
                  type="button"
                  title={cue.id + ' · ' + cue.startTime + 's–' + cue.endTime + 's'}
                  data-active={activeCueIds.has(cue.id)}
                  data-highlighted={highlightCueIds?.has(cue.id) === true}
                  onClick={(event) => {
                    event.stopPropagation();
                    onSeek(cue.startTime);
                  }}
                  style={{
                    left: (cue.startTime / duration) * 100 + '%',
                    width:
                      Math.max(0.35, ((cue.endTime - cue.startTime) / duration) * 100) + '%',
                  }}
                  className={
                    'obs-cue-bar obs-cue-' +
                    cue.type +
                    ' absolute inset-y-1.5 ' +
                    UI_TOKENS.size.cueBarMin +
                    ' rounded-sm'
                  }
                />
              ))}
            </div>
          ))}

          <div className="pointer-events-none relative h-4 shrink-0">
            {ticks.map((t) => (
              <div
                key={t}
                style={{ left: (t / duration) * 100 + '%' }}
                className="absolute top-0 -translate-x-1/2 font-mono text-micro tabular-nums text-text-faint"
              >
                {t}s
              </div>
            ))}
          </div>

          <div
            ref={needleRef}
            data-playhead="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-full will-change-transform"
          >
            <div className={'obs-playhead h-full ' + UI_TOKENS.size.needle} />
          </div>
        </div>
      </div>
    </div>
  );
}
