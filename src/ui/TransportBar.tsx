import { formatTimecode } from './format';
import { PauseIcon, PlayIcon, StepBackIcon, StepForwardIcon } from './icons';
import { UI_TOKENS } from './tokens';

const PLAYBACK_RATES: readonly number[] = [0.5, 1, 1.5];

export interface TransportBarProps {
  isPlaying: boolean;
  playbackRate: number;
  timestampSec: number;
  durationSec: number;
  onTogglePlay: () => void;
  onStepFrames: (frames: number) => void;
  onSetPlaybackRate: (rate: number) => void;
}

/** Master-clock transport: play/pause, frame stepping, rate and the live timecode. */
export function TransportBar({
  isPlaying,
  playbackRate,
  timestampSec,
  durationSec,
  onTogglePlay,
  onStepFrames,
  onSetPlaybackRate,
}: TransportBarProps) {
  return (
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

      <div role="group" aria-label="Frame stepping" className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onStepFrames(-1)}
          className={UI_TOKENS.button.iconPill}
          aria-label="Step back one frame"
          title="Step back one frame ([)"
        >
          <StepBackIcon className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onStepFrames(1)}
          className={UI_TOKENS.button.iconPill}
          aria-label="Step forward one frame"
          title="Step forward one frame (])"
        >
          <StepForwardIcon className="h-3.5 w-3.5" />
        </button>
      </div>

      <div role="group" aria-label="Playback rate" className={UI_TOKENS.button.segmentedGroup}>
        {PLAYBACK_RATES.map((rate) => (
          <button
            key={rate}
            type="button"
            aria-pressed={playbackRate === rate}
            onClick={() => onSetPlaybackRate(rate)}
            className={
              playbackRate === rate
                ? UI_TOKENS.button.segmentedItemActive + ' font-mono'
                : UI_TOKENS.button.segmentedItem + ' font-mono'
            }
          >
            {rate}×
          </button>
        ))}
      </div>

      <div className="flex items-baseline gap-1.5 pl-1 font-mono tabular-nums">
        <span className="text-sm font-semibold text-text-main">
          {formatTimecode(timestampSec)}
        </span>
        <span className="text-[11px] text-text-faint">/ {formatTimecode(durationSec)}</span>
      </div>
    </div>
  );
}
