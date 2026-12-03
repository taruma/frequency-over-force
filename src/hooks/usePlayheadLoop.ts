import { useEffect, useRef } from 'react';
import type { MediaClockDriver } from '../media/mediaTypes';

/**
 * Drives the timeline playhead at 60fps while playing.
 *
 * This is a *consumer* of the master clock, never a second clock: every tick reads
 * `driver.getCurrentTime()`. The loop only runs while `isPlaying`; while paused the
 * playhead is positioned from the ~10Hz UI snapshot, so an idle app spins no frames.
 */
export function usePlayheadLoop(
  driverRef: React.RefObject<MediaClockDriver | null>,
  isPlaying: boolean,
  onTick: (timeSec: number) => void,
): void {
  const onTickRef = useRef(onTick);
  onTickRef.current = onTick;

  useEffect(() => {
    if (!isPlaying) return;
    let frameId = 0;
    const tick = () => {
      const driver = driverRef.current;
      if (driver) onTickRef.current(driver.getCurrentTime());
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [driverRef, isPlaying]);
}
