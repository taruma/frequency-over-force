import { useCallback, useEffect, useRef } from 'react';
import type { CueType, FofDataset } from '../core/dataset';
import type { MediaClockDriver } from '../media/mediaTypes';
import { usePlayheadLoop } from '../hooks/usePlayheadLoop';

const TRACKS: ReadonlyArray<{ type: CueType; label: string; bar: string; activeBar: string }> = [
  { type: 'shot', label: 'Shot', bar: 'bg-violet-500/40', activeBar: 'bg-violet-400' },
  { type: 'action', label: 'Action', bar: 'bg-sky-500/40', activeBar: 'bg-sky-400' },
  { type: 'audio', label: 'Audio', bar: 'bg-emerald-500/40', activeBar: 'bg-emerald-400' },
  { type: 'dialogue', label: 'Dialogue', bar: 'bg-amber-500/40', activeBar: 'bg-amber-400' },
  { type: 'environment', label: 'Environ', bar: 'bg-teal-500/40', activeBar: 'bg-teal-400' },
];

const TICK_SECONDS = 10;

export interface CueTimelineProps {
  dataset: FofDataset;
  driverRef: React.RefObject<MediaClockDriver | null>;
  isPlaying: boolean;
  /** ~10Hz snapshot timestamp; positions the playhead while paused. */
  timestampSec: number;
  activeCueIds: ReadonlySet<string>;
  highlightCueIds?: ReadonlySet<string>;
  onSeek: (targetSec: number) => void;
}

export function CueTimeline({
  dataset,
  driverRef,
  isPlaying,
  timestampSec,
  activeCueIds,
  highlightCueIds,
  onSeek,
}: CueTimelineProps) {
  const duration = dataset.film.durationSec;
  const needleRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const placeNeedle = useCallback(
    (timeSec: number) => {
      const needle = needleRef.current;
      if (!needle) return;
      const pct = Math.max(0, Math.min(100, (timeSec / duration) * 100));
      needle.style.transform = `translateX(${pct}%)`;
    },
    [duration],
  );

  // 60fps imperative needle while playing; snapshot-driven while paused.
  usePlayheadLoop(driverRef, isPlaying, placeNeedle);

  useEffect(() => {
    if (!isPlaying) placeNeedle(timestampSec);
  }, [isPlaying, timestampSec, placeNeedle]);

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
    <div className="flex h-full min-h-0 flex-col bg-slate-950">
      <div className="flex items-center gap-2 border-b border-slate-800 px-3 py-1 text-[11px] uppercase tracking-wide text-slate-400">
        <span className="w-20 shrink-0">Timeline</span>
        <span className="text-slate-500">
          {dataset.stats.cueCount} cues · {dataset.shots.length} shots · {duration}s
        </span>
      </div>

      <div className="flex min-h-0 flex-1">
        <div className="w-20 shrink-0 border-r border-slate-800">
          <div className="h-5 border-b border-slate-900 px-2 text-[10px] leading-5 text-slate-500">
            Shots
          </div>
          {TRACKS.map((track) => (
            <div
              key={track.type}
              className="h-5 border-b border-slate-900 px-2 text-[10px] leading-5 text-slate-400"
            >
              {track.label}
            </div>
          ))}
        </div>

        <div
          ref={trackRef}
          onClick={handleTrackClick}
          data-timeline-track="true"
          className="relative min-w-0 flex-1 cursor-pointer select-none"
        >
          <div className="relative h-5 border-b border-slate-900">
            {dataset.shots.map((shot) => (
              <div
                key={shot.id}
                data-shot-band={shot.id}
                title={`${shot.id} · ${shot.label}`}
                style={{
                  left: `${(shot.startSec / duration) * 100}%`,
                  width: `${((shot.endSec - shot.startSec) / duration) * 100}%`,
                }}
                className="absolute inset-y-0.5 overflow-hidden rounded-sm bg-slate-700/50 px-1 text-[9px] leading-4 text-slate-300"
              >
                {shot.id.replace('shot-', '')}
              </div>
            ))}
          </div>

          {TRACKS.map((track) => (
            <div key={track.type} className="relative h-5 border-b border-slate-900">
              {dataset.cues
                .filter((cue) => cue.type === track.type)
                .map((cue) => {
                  const isActive = activeCueIds.has(cue.id);
                  const isHighlighted = highlightCueIds?.has(cue.id) === true;
                  return (
                    <button
                      key={cue.id}
                      type="button"
                      title={`${cue.id} · ${cue.startTime}s–${cue.endTime}s`}
                      onClick={(event) => {
                        event.stopPropagation();
                        onSeek(cue.startTime);
                      }}
                      style={{
                        left: `${(cue.startTime / duration) * 100}%`,
                        width: `${Math.max(0.35, ((cue.endTime - cue.startTime) / duration) * 100)}%`,
                      }}
                      className={`absolute inset-y-1 min-w-[2px] rounded-sm ${isActive ? track.activeBar : track.bar} ${isHighlighted ? 'ring-1 ring-amber-300' : ''}`}
                    />
                  );
                })}
            </div>
          ))}

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-3">
            {ticks.map((t) => (
              <div
                key={t}
                style={{ left: `${(t / duration) * 100}%` }}
                className="absolute bottom-0 -translate-x-1/2 text-[9px] text-slate-600"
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
            <div className="h-full w-0.5 bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.8)]" />
          </div>
        </div>
      </div>
    </div>
  );
}
