// Adapted from stageflow/stageplay src/media/mediaTypes.ts (read-only reference).
// Trimmed to this project's two supported sources: the YouTube film and the
// procedural performance.now() fallback (there is no HTML5 <video> driver).

/** Media source kinds supported by this project. */
export type MediaSourceKind = 'youtube' | 'procedural';

export interface MediaSourceInfo {
  kind: MediaSourceKind;
  url: string;
  youtubeId?: string;
}

/** A player-side failure surfaced to the HUD. */
export interface MediaPlayerError {
  /** Player error code (YouTube IFrame API codes; 0 when unknown). */
  code: number;
  /** Human-readable explanation for the HUD. */
  message: string;
}

export interface MediaClockStateCallbacks {
  /** Fired once when the driver can accept transport commands. */
  onReady?: () => void;
  /** Fired when the player reports a playback error. */
  onError?: (error: MediaPlayerError) => void;
  onPlayStateChange?: (isPlaying: boolean) => void;
  onDurationChange?: (durationSec: number) => void;
  onRateChange?: (rate: number) => void;
  onEnded?: () => void;
  onSeekSettled?: () => void;
}

/**
 * The single master clock contract. Every consumer (3D stage, timeline playhead,
 * active cues, script reader) reads time from exactly one driver instance.
 */
export interface MediaClockDriver {
  readonly kind: MediaSourceKind;
  isReady(): boolean;
  isPlaying(): boolean;
  getCurrentTime(): number; // Frame-accurate in seconds at 60fps
  getDuration(): number;    // Total duration in seconds
  getPlaybackRate(): number;
  isMuted(): boolean;
  play(): Promise<void>;
  pause(): void;
  seek(timeSec: number): void;
  setDuration?(durationSec: number): void;
  setPlaybackRate(rate: number): void;
  setMuted(muted: boolean): void;
  destroy(): void;
}

/**
 * Extracts an 11-character YouTube video ID from standard watch, short, embed
 * URLs, youtu.be links, or a bare 11-character ID.
 */
export function extractYouTubeId(url: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
    /^([a-zA-Z0-9_-]{11})$/,
  ];
  for (const regex of patterns) {
    const match = trimmed.match(regex);
    if (match && match[1]) {
      return match[1];
    }
  }
  return null;
}

/**
 * Classifies a media URL into 'youtube' or 'procedural'.
 * - 'youtube': youtube.com watch/shorts/embed URLs, youtu.be links, bare 11-char IDs.
 * - 'procedural': everything else, including 'procedural://...' and empty strings.
 */
export function classifyMediaSource(rawUrl: string): MediaSourceInfo {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed || trimmed.startsWith('procedural://')) {
    return {
      kind: 'procedural',
      url: trimmed || 'procedural://demo',
    };
  }

  const ytId = extractYouTubeId(trimmed);
  if (ytId) {
    return {
      kind: 'youtube',
      url: trimmed,
      youtubeId: ytId,
    };
  }

  return {
    kind: 'procedural',
    url: trimmed,
  };
}
