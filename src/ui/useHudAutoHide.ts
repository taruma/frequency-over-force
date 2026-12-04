import { useCallback, useEffect, useRef, useState } from 'react';

/** How long playback may run without input before the HUD fades out. */
export const HUD_IDLE_MS = 2600;

/**
 * Video-player style HUD visibility: awake while paused, and while playing only
 * for a short window after the last pointer or key activity.
 *
 * Pointer moves are frequent, so the hook only schedules a timer and calls
 * `setIdle(false)` — React bails out when the value is unchanged, so an idle
 * HUD costs no renders.
 */
export function useHudAutoHide(isPlaying: boolean): { hudAwake: boolean } {
  const [idle, setIdle] = useState(false);
  const timerRef = useRef<number | null>(null);
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const wake = useCallback(() => {
    clearTimer();
    setIdle(false);
    if (isPlayingRef.current) {
      timerRef.current = window.setTimeout(() => setIdle(true), HUD_IDLE_MS);
    }
  }, [clearTimer]);

  useEffect(() => {
    wake();
    return clearTimer;
  }, [isPlaying, wake, clearTimer]);

  useEffect(() => {
    const onActivity = () => wake();
    window.addEventListener('pointermove', onActivity, { passive: true });
    window.addEventListener('pointerdown', onActivity, { passive: true });
    window.addEventListener('keydown', onActivity);
    return () => {
      window.removeEventListener('pointermove', onActivity);
      window.removeEventListener('pointerdown', onActivity);
      window.removeEventListener('keydown', onActivity);
    };
  }, [wake]);

  return { hudAwake: !idle };
}
