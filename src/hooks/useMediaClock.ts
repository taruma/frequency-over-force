import { useCallback, useEffect, useRef, useState } from 'react';
import type { MediaClockDriver, MediaPlayerError, MediaSourceKind } from '../media/mediaTypes';
import { ProceduralMediaDriver } from '../media/proceduralMediaDriver';
import { YouTubeMediaDriver } from '../media/youtubeMediaDriver';

/** Single-frame step for `[` / `]` frame stepping (~33.3ms at 30fps). */
export const FRAME_STEP_SECONDS = 1 / 30;

export interface UseMediaClockOptions {
  youtubeId: string;
  durationSec: number;
  /**
   * Persistent host node the YouTube player is mounted into exactly once. The HUD
   * layer owns this node, so it is null until the film window mounts: the driver
   * is then deferred instead of silently degrading to the procedural clock.
   */
  container: HTMLElement | null;
  /** Force the procedural clock (offline / headless verification). */
  forceProcedural?: boolean;
  /** Fired on every manual seek, frame step, restart and settled async seek. */
  onTimeJump?: () => void;
}

export interface UseMediaClockResult {
  driverRef: React.RefObject<MediaClockDriver | null>;
  sourceKind: MediaSourceKind;
  isReady: boolean;
  isPlaying: boolean;
  playbackRate: number;
  isMuted: boolean;
  durationSec: number;
  lastManualSeekIdRef: React.RefObject<number>;
  /** Last player-side failure, or null while the player is healthy. */
  playerError: MediaPlayerError | null;
  clearPlayerError: () => void;
  togglePlay: () => void;
  pause: () => void;
  seek: (targetSec: number) => void;
  stepFrames: (frameCount: number) => void;
  setPlaybackRate: (rate: number) => void;
  toggleMute: () => void;
}

/**
 * Owns the single master clock. The driver is created once per source and is
 * never recreated by UI state changes (camera mode, panel layout, cue selection),
 * so the YouTube iframe is never remounted and audio/clock continuity is preserved.
 */
export function useMediaClock(options: UseMediaClockOptions): UseMediaClockResult {
  const { youtubeId, durationSec, container, forceProcedural = false, onTimeJump } = options;

  const driverRef = useRef<MediaClockDriver | null>(null);
  const lastManualSeekIdRef = useRef<number>(0);
  const onTimeJumpRef = useRef(onTimeJump);
  onTimeJumpRef.current = onTimeJump;
  const durationRef = useRef(durationSec);
  durationRef.current = durationSec;

  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRateState] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  // Report the intended source immediately; the driver itself may still be pending its host node.
  const wantsYouTube = !forceProcedural && Boolean(youtubeId);
  const [sourceKind, setSourceKind] = useState<MediaSourceKind>(
    wantsYouTube ? 'youtube' : 'procedural',
  );
  const [isReady, setIsReady] = useState(false);
  const [playerError, setPlayerError] = useState<MediaPlayerError | null>(null);

  useEffect(() => {
    driverRef.current?.setDuration?.(durationSec);
  }, [durationSec]);

  useEffect(() => {
    setIsReady(false);
    setPlayerError(null);
    // The film host is a DOM node owned by the HUD layer. Until it exists there is
    // nothing to mount the player into, so wait for it rather than falling back to
    // the procedural clock for the whole session.
    if (!forceProcedural && youtubeId && !container) {
      setIsPlaying(false);
      return;
    }

    const callbacks = {
      onReady: () => setIsReady(true),
      onPlayStateChange: (playing: boolean) => {
        setIsPlaying(playing);
        // Playback really started, so any earlier player error is stale.
        if (playing) setPlayerError(null);
      },
      onRateChange: (rate: number) => setPlaybackRateState(rate),
      onEnded: () => setIsPlaying(false),
      onSeekSettled: () => onTimeJumpRef.current?.(),
      onError: (error: MediaPlayerError) => setPlayerError(error),
    };

    const driver: MediaClockDriver =
      !forceProcedural && youtubeId && container
        ? new YouTubeMediaDriver(container, youtubeId, durationRef.current, callbacks)
        : new ProceduralMediaDriver(durationRef.current, callbacks);

    setSourceKind(driver.kind);
    driverRef.current = driver;
    lastManualSeekIdRef.current += 1;
    onTimeJumpRef.current?.();

    return () => {
      driver.destroy();
      if (driverRef.current === driver) driverRef.current = null;
    };
  }, [youtubeId, forceProcedural, container]);

  const seek = useCallback((targetSec: number) => {
    const driver = driverRef.current;
    if (!driver) return;
    // The score duration is the film ceiling; YouTube can report a slightly longer container duration.
    driver.seek(Math.max(0, Math.min(durationRef.current, targetSec)));
    lastManualSeekIdRef.current += 1;
    onTimeJumpRef.current?.();
  }, []);

  const pause = useCallback(() => {
    driverRef.current?.pause();
  }, []);

  const togglePlay = useCallback(() => {
    const driver = driverRef.current;
    if (!driver) return;
    if (driver.isPlaying()) {
      driver.pause();
      return;
    }
    if (driver.getCurrentTime() >= driver.getDuration() - 0.05) {
      driver.seek(0);
      lastManualSeekIdRef.current += 1;
      onTimeJumpRef.current?.();
    }
    void driver.play();
  }, []);

  const stepFrames = useCallback((frameCount: number) => {
    const driver = driverRef.current;
    if (!driver) return;
    if (driver.isPlaying()) driver.pause();
    const nextSec = driver.getCurrentTime() + frameCount * FRAME_STEP_SECONDS;
    driver.seek(Math.max(0, Math.min(durationRef.current, nextSec)));
    lastManualSeekIdRef.current += 1;
    onTimeJumpRef.current?.();
  }, []);

  const setPlaybackRate = useCallback((rate: number) => {
    driverRef.current?.setPlaybackRate(rate);
    setPlaybackRateState(rate);
  }, []);

  const clearPlayerError = useCallback(() => setPlayerError(null), []);

  const toggleMute = useCallback(() => {
    const driver = driverRef.current;
    if (!driver) return;
    const next = !driver.isMuted();
    driver.setMuted(next);
    setIsMuted(next);
  }, []);

  return {
    driverRef,
    sourceKind,
    isReady,
    isPlaying,
    playbackRate,
    isMuted,
    durationSec,
    lastManualSeekIdRef,
    playerError,
    clearPlayerError,
    togglePlay,
    pause,
    seek,
    stepFrames,
    setPlaybackRate,
    toggleMute,
  };
}
