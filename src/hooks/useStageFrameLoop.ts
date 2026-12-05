import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CameraViewMode, SphericalPose, StageFrame, StageScore } from '../core/stage';
import { computeStageFrame } from '../core/stage';
import { cloneSphericalPose } from '../core/stage/sphericalMath';
import type { MediaClockDriver } from '../media/mediaTypes';

/** ~10Hz React UI cadence during continuous playback. */
export const UI_SYNC_INTERVAL_MS = 95;
/** Free-orbit telemetry throttle while dragging. */
export const ORBIT_SYNC_INTERVAL_MS = 80;
/** Trailing flush so the final resting orbit pose always reaches React state. */
export const ORBIT_TRAILING_MS = 85;

export interface StageUiSnapshot {
  timestampSec: number;
  frame: StageFrame;
  liveViewportPose: SphericalPose;
}

export interface LoopWindow {
  startSec: number;
  endSec: number;
}

export interface UseStageFrameLoopResult {
  cameraMode: CameraViewMode;
  setCameraMode: (mode: CameraViewMode) => void;
  frameRef: React.RefObject<StageFrame>;
  liveViewportPoseRef: React.RefObject<SphericalPose>;
  uiSnapshot: StageUiSnapshot;
  evaluateTick60fps: () => StageFrame;
  notifyFreeOrbitChange: (newPose: SphericalPose, immediate?: boolean) => void;
  forceSyncUi: () => void;
  /** Re-evaluate the frame and publish it immediately (manual seek / frame step while paused). */
  syncNow: () => void;
}

/**
 * Pure idle guard: while paused with an unchanged timestamp, unchanged score and no
 * pending manual seek, the previous frame is reused so a demand-mode canvas can spin
 * at zero evaluation cost.
 */
export function canReuseIdleStageFrame(
  isDriverPlaying: boolean,
  manualSeekOccurred: boolean,
  currentSec: number,
  prevTimeSec: number,
  currentScore: StageScore,
  lastEvaluatedScore: StageScore,
): boolean {
  return (
    !isDriverPlaying &&
    !manualSeekOccurred &&
    Math.abs(currentSec - prevTimeSec) <= 1e-6 &&
    currentScore === lastEvaluatedScore
  );
}

/** Zero-allocation entity cue change detector for the 60fps tick. */
function hasEntityCueChanged(next: StageFrame, prev: StageFrame): boolean {
  const list = next.entitiesList;
  for (let i = 0; i < list.length; i += 1) {
    const entity = list[i];
    if (entity.cueId !== prev.entitiesById.get(entity.id)?.cueId) return true;
  }
  return false;
}

/**
 * Dual-tier engine: Tier 1 mutates `frameRef` at 60fps with zero React churn;
 * Tier 2 publishes a throttled ~10Hz snapshot, firing immediately on shot cuts,
 * entity cue boundaries, pause and manual seeks.
 */
export interface StageFrameLoopOptions {
  /** The camera mode the loop opens in. The observatory opens on the reset view (Free Orbit). */
  initialCameraMode?: CameraViewMode;
}

export function useStageFrameLoop(
  score: StageScore,
  driverRef: React.RefObject<MediaClockDriver | null>,
  isPlaying: boolean,
  lastManualSeekIdRef: React.RefObject<number>,
  loopWindow: LoopWindow | null = null,
  endSec = Number.POSITIVE_INFINITY,
  options: StageFrameLoopOptions = {},
): UseStageFrameLoopResult {
  const [cameraMode, setCameraModeState] = useState<CameraViewMode>(
    options.initialCameraMode ?? 'scripted',
  );

  const initFrameRef = useRef<StageFrame | null>(null);
  if (initFrameRef.current === null) {
    initFrameRef.current = computeStageFrame(0, score);
  }
  const initialFrame = initFrameRef.current;

  const frameRef = useRef<StageFrame>(initialFrame);
  const lastEvaluatedScoreRef = useRef<StageScore>(score);
  const liveViewportPoseRef = useRef<SphericalPose>(
    cloneSphericalPose(initialFrame.observerCamera.transform.pose),
  );
  const lastUiSyncPerfMsRef = useRef<number>(0);
  const trailingSyncTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastHandledSeekIdRef = useRef<number>(lastManualSeekIdRef.current);

  const [uiSnapshot, setUiSnapshot] = useState<StageUiSnapshot>(() => ({
    timestampSec: 0,
    frame: initialFrame,
    liveViewportPose: cloneSphericalPose(initialFrame.observerCamera.transform.pose),
  }));

  const forceSyncUi = useCallback(() => {
    lastUiSyncPerfMsRef.current = performance.now();
    setUiSnapshot({
      timestampSec: frameRef.current.timestampSec,
      frame: frameRef.current,
      liveViewportPose: cloneSphericalPose(liveViewportPoseRef.current),
    });
  }, []);

  // Re-evaluate synchronously before paint when score, play state or camera mode changes.
  useLayoutEffect(() => {
    const t = driverRef.current?.getCurrentTime() ?? 0;
    const nextFrame = computeStageFrame(t, score);
    frameRef.current = nextFrame;
    lastEvaluatedScoreRef.current = score;

    if (cameraMode === 'scripted') {
      liveViewportPoseRef.current = cloneSphericalPose(nextFrame.observerCamera.transform.pose);
    } else if (cameraMode === 'stage-pov') {
      liveViewportPoseRef.current = cloneSphericalPose(nextFrame.stageCamera.transform.pose);
    }
    forceSyncUi();
  }, [score, isPlaying, cameraMode, driverRef, forceSyncUi]);

  const setCameraMode = useCallback((mode: CameraViewMode) => {
    setCameraModeState(mode);
    if (mode === 'scripted') {
      liveViewportPoseRef.current = cloneSphericalPose(
        frameRef.current.observerCamera.transform.pose,
      );
    } else if (mode === 'stage-pov') {
      liveViewportPoseRef.current = cloneSphericalPose(
        frameRef.current.stageCamera.transform.pose,
      );
    }
    lastUiSyncPerfMsRef.current = performance.now();
    setUiSnapshot({
      timestampSec: frameRef.current.timestampSec,
      frame: frameRef.current,
      liveViewportPose: cloneSphericalPose(liveViewportPoseRef.current),
    });
  }, []);

  useEffect(() => {
    return () => {
      if (trailingSyncTimeoutRef.current) {
        clearTimeout(trailingSyncTimeoutRef.current);
        trailingSyncTimeoutRef.current = null;
      }
    };
  }, []);

  const notifyFreeOrbitChange = useCallback((newPose: SphericalPose, immediate = false) => {
    liveViewportPoseRef.current = cloneSphericalPose(newPose);

    if (immediate) {
      if (trailingSyncTimeoutRef.current) {
        clearTimeout(trailingSyncTimeoutRef.current);
        trailingSyncTimeoutRef.current = null;
      }
      lastUiSyncPerfMsRef.current = performance.now();
      setUiSnapshot({
        timestampSec: frameRef.current.timestampSec,
        frame: frameRef.current,
        liveViewportPose: cloneSphericalPose(liveViewportPoseRef.current),
      });
      return;
    }

    const now = performance.now();
    if (now - lastUiSyncPerfMsRef.current >= ORBIT_SYNC_INTERVAL_MS) {
      if (trailingSyncTimeoutRef.current) {
        clearTimeout(trailingSyncTimeoutRef.current);
        trailingSyncTimeoutRef.current = null;
      }
      lastUiSyncPerfMsRef.current = now;
      setUiSnapshot({
        timestampSec: frameRef.current.timestampSec,
        frame: frameRef.current,
        liveViewportPose: cloneSphericalPose(liveViewportPoseRef.current),
      });
    } else if (!trailingSyncTimeoutRef.current) {
      trailingSyncTimeoutRef.current = setTimeout(() => {
        trailingSyncTimeoutRef.current = null;
        lastUiSyncPerfMsRef.current = performance.now();
        setUiSnapshot({
          timestampSec: frameRef.current.timestampSec,
          frame: frameRef.current,
          liveViewportPose: cloneSphericalPose(liveViewportPoseRef.current),
        });
      }, ORBIT_TRAILING_MS);
    }
  }, []);

  /**
   * Called once per rendered frame from the canvas at the EVALUATE_FRAME priority.
   * Mutates `frameRef` only; React state is touched at most every 95ms, or
   * immediately on a shot cut, entity cue boundary or manual seek.
   */
  const evaluateTick60fps = useCallback((): StageFrame => {
    const driver = driverRef.current;
    let currentSec = driver ? driver.getCurrentTime() : 0;
    const prevFrame = frameRef.current;
    const prevTime = prevFrame.timestampSec;

    const manualSeekOccurred =
      lastHandledSeekIdRef.current !== lastManualSeekIdRef.current ||
      Math.abs(currentSec - prevTime) > 0.5;
    if (manualSeekOccurred) {
      lastHandledSeekIdRef.current = lastManualSeekIdRef.current;
    }

    const driverPlaying = Boolean(driver?.isPlaying());
    if (
      canReuseIdleStageFrame(
        driverPlaying,
        manualSeekOccurred,
        currentSec,
        prevTime,
        score,
        lastEvaluatedScoreRef.current,
      )
    ) {
      return prevFrame;
    }

    // Bounded loop window (Phase 4 cue looping) — never traps manual seeks.
    if (loopWindow && driver && driverPlaying && !manualSeekOccurred) {
      if (currentSec >= loopWindow.endSec - 0.02) {
        driver.seek(loopWindow.startSec);
        currentSec = loopWindow.startSec;
      }
    }

    // Film ceiling: the score duration wins over a longer container duration reported by YouTube.
    if (driver && driverPlaying && currentSec >= endSec - 0.02) {
      driver.pause();
      currentSec = endSec;
    }

    const prevShotId = prevFrame.activeShot?.id ?? null;
    const nextFrame = computeStageFrame(currentSec, score);
    frameRef.current = nextFrame;
    lastEvaluatedScoreRef.current = score;

    if (cameraMode === 'scripted' && driverPlaying) {
      liveViewportPoseRef.current = cloneSphericalPose(nextFrame.observerCamera.transform.pose);
    } else if (cameraMode === 'stage-pov') {
      liveViewportPoseRef.current = cloneSphericalPose(nextFrame.stageCamera.transform.pose);
    }

    const now = performance.now();
    const shotChanged = (nextFrame.activeShot?.id ?? null) !== prevShotId;
    const entityCueChanged = hasEntityCueChanged(nextFrame, prevFrame);
    const timeChanged = Math.abs(currentSec - prevTime) > 0.0005;

    if (
      shotChanged ||
      entityCueChanged ||
      (timeChanged && now - lastUiSyncPerfMsRef.current >= UI_SYNC_INTERVAL_MS)
    ) {
      lastUiSyncPerfMsRef.current = now;
      setUiSnapshot({
        timestampSec: nextFrame.timestampSec,
        frame: nextFrame,
        liveViewportPose: cloneSphericalPose(liveViewportPoseRef.current),
      });
    }

    return nextFrame;
  }, [driverRef, loopWindow, endSec, score, cameraMode, lastManualSeekIdRef]);

  /**
   * Immediate re-evaluation for manual seeks and frame steps while paused, where the
   * demand-mode canvas would otherwise never run a tick and the stage would not snap.
   */
  const syncNow = useCallback(() => {
    evaluateTick60fps();
    forceSyncUi();
  }, [evaluateTick60fps, forceSyncUi]);

  return {
    cameraMode,
    setCameraMode,
    frameRef,
    liveViewportPoseRef,
    uiSnapshot,
    evaluateTick60fps,
    notifyFreeOrbitChange,
    forceSyncUi,
    syncNow,
  };
}
