// Adapted from stageflow/stageplay src/media/youtubeMediaDriver.ts (read-only reference).
// Pure clock math extracted from the driver: no DOM, no timers, no player, no
// imports from the driver. Every function takes an explicit state object and an
// injected 'nowMs' so the whole clock is deterministic and unit-testable.

/** Jitter inside this deadband leaves the active extrapolation untouched. */
export const YOUTUBE_DRIFT_DEADBAND_SEC = 0.025;
/** Drift at or below this bound is reconciled softly (re-anchor + rate trim). */
export const YOUTUBE_DRIFT_SOFT_MAX_SEC = 0.25;
/** Proportional gain used to trim the playback rate during soft drift. */
export const YOUTUBE_DRIFT_GAIN = 0.8;
/** Lower bound of the proportional playback-rate trim. */
export const YOUTUBE_DRIFT_MIN_SCALE = 0.85;
/** Upper bound of the proportional playback-rate trim. */
export const YOUTUBE_DRIFT_MAX_SCALE = 1.15;
/** Maximum silent extrapolation ahead of the last polled YouTube timestamp. */
export const YOUTUBE_MAX_SILENT_EXTRAPOLATION_SEC = 0.75;
/** YouTube is considered caught up with a pending seek inside this window. */
export const YOUTUBE_SEEK_CATCHUP_SEC = 1.5;
/** Safety timeout releasing the in-flight seek latch. */
export const YOUTUBE_SEEK_TIMEOUT_MS = 600;
/** Minimum change between two polled samples to be treated as a new sample. */
export const YOUTUBE_CLOCK_SAMPLE_EPSILON_SEC = 0.001;

/** Which drift band a polled sample fell into. */
export type YouTubeDriftBand = 'deadband' | 'soft' | 'snap';

/**
 * Complete mutable-free state of the YouTube master clock.
 * The driver owns exactly one instance and swaps it immutably per update.
 */
export interface YouTubeClockState {
  /** Video-time the extrapolation anchor points at. */
  anchorVideoTimeSec: number;
  /** performance.now()-style timestamp the anchor was taken at. */
  anchorPerfTimeMs: number;
  /** Proportional playback-rate trim applied while reconciling drift. */
  driftRateScale: number;
  /** Last authoritative timestamp reported by player.getCurrentTime(). */
  lastPolledYtTime: number;
  /** Authoritative playback rate. */
  playbackRate: number;
  /** Whether the driver is currently playing. */
  playing: boolean;
  /** Whether YouTube is currently buffering (extrapolation frozen). */
  buffering: boolean;
  /** Target of an in-flight seek, or null when no seek is pending. */
  pendingSeekTarget: number | null;
  /** Timestamp at which the pending seek was armed. */
  pendingSeekTimestampMs: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** Creates a fresh clock state, optionally overriding individual fields. */
export function createYouTubeClockState(
  init: Partial<YouTubeClockState> = {},
): YouTubeClockState {
  return {
    anchorVideoTimeSec: 0,
    anchorPerfTimeMs: 0,
    driftRateScale: 1.0,
    lastPolledYtTime: 0,
    playbackRate: 1.0,
    playing: false,
    buffering: false,
    pendingSeekTarget: null,
    pendingSeekTimestampMs: 0,
    ...init,
  };
}

/**
 * 60fps drift-corrected extrapolation.
 *
 *   t = anchorVideoTimeSec + ((nowMs - anchorPerfTimeMs) / 1000) * playbackRate * driftRateScale
 *
 * capped at 'lastPolledYtTime + 0.75 * playbackRate' so a stalled iframe can
 * never drift unboundedly ahead of the frozen video frames.
 *
 * While paused or buffering the extrapolation is frozen on the anchor.
 */
export function extrapolateYouTubeClock(
  state: YouTubeClockState,
  nowMs: number,
  durationSec: number,
): number {
  if (!state.playing || state.buffering) {
    return clamp(state.anchorVideoTimeSec, 0, durationSec);
  }
  const elapsedSec =
    ((nowMs - state.anchorPerfTimeMs) / 1000) *
    state.playbackRate *
    state.driftRateScale;
  const rawTarget = state.anchorVideoTimeSec + elapsedSec;
  const silentCap = Math.max(
    state.anchorVideoTimeSec,
    state.lastPolledYtTime +
      YOUTUBE_MAX_SILENT_EXTRAPOLATION_SEC * state.playbackRate,
  );
  return clamp(Math.min(rawTarget, silentCap), 0, durationSec);
}

export interface YouTubeClockReconcileResult {
  state: YouTubeClockState;
  /** The extrapolated timestamp the raw sample was compared against. */
  extrapolatedTimeSec: number;
  reanchored: boolean;
  snapped: boolean;
  driftBand: YouTubeDriftBand;
}

/**
 * Pure drift reconciliation between YouTube's asynchronous postMessage clock
 * and our 60fps performance.now() extrapolation anchor.
 * - abs(drift) <= 25ms: deadband, the extrapolation is left untouched.
 * - 25ms < abs(drift) <= 250ms: re-anchor at the current extrapolated timestamp
 *   and trim the playback rate proportionally (0.85x .. 1.15x).
 * - abs(drift) > 250ms: snap to YouTube's authoritative timestamp.
 */
export function reconcileYouTubeClockSample(params: {
  state: YouTubeClockState;
  rawYtTime: number;
  nowMs: number;
  durationSec: number;
}): YouTubeClockReconcileResult {
  const { state, rawYtTime, nowMs, durationSec } = params;
  const extrapolatedTimeSec = extrapolateYouTubeClock(state, nowMs, durationSec);
  const drift = rawYtTime - extrapolatedTimeSec;
  const absDrift = Math.abs(drift);

  if (absDrift <= YOUTUBE_DRIFT_DEADBAND_SEC) {
    // Inside the deadband the extrapolation must not move. A pending rate trim
    // is released by re-anchoring on the current extrapolated timestamp, which
    // keeps the extrapolated value identical.
    if (Math.abs(state.driftRateScale - 1.0) > 1e-6) {
      return {
        state: {
          ...state,
          anchorVideoTimeSec: extrapolatedTimeSec,
          anchorPerfTimeMs: nowMs,
          driftRateScale: 1.0,
        },
        extrapolatedTimeSec,
        reanchored: true,
        snapped: false,
        driftBand: 'deadband',
      };
    }
    return {
      state,
      extrapolatedTimeSec,
      reanchored: false,
      snapped: false,
      driftBand: 'deadband',
    };
  }

  if (absDrift <= YOUTUBE_DRIFT_SOFT_MAX_SEC) {
    const rateScale = clamp(
      1.0 + drift * YOUTUBE_DRIFT_GAIN,
      YOUTUBE_DRIFT_MIN_SCALE,
      YOUTUBE_DRIFT_MAX_SCALE,
    );
    return {
      state: {
        ...state,
        anchorVideoTimeSec: extrapolatedTimeSec,
        anchorPerfTimeMs: nowMs,
        driftRateScale: rateScale,
      },
      extrapolatedTimeSec,
      reanchored: true,
      snapped: false,
      driftBand: 'soft',
    };
  }

  return {
    state: {
      ...state,
      anchorVideoTimeSec: rawYtTime,
      anchorPerfTimeMs: nowMs,
      driftRateScale: 1.0,
    },
    extrapolatedTimeSec,
    reanchored: true,
    snapped: true,
    driftBand: 'snap',
  };
}

/**
 * True when a pending seek no longer needs to be latched: either YouTube caught
 * up within 1.5s of the target, or the 600ms safety timeout fired.
 */
export function isYouTubeSeekSettled(
  state: YouTubeClockState,
  rawYtTime: number,
  nowMs: number,
): boolean {
  if (state.pendingSeekTarget === null) {
    return true;
  }
  if (
    typeof rawYtTime === 'number' &&
    Number.isFinite(rawYtTime) &&
    Math.abs(rawYtTime - state.pendingSeekTarget) < YOUTUBE_SEEK_CATCHUP_SEC
  ) {
    return true;
  }
  return nowMs - state.pendingSeekTimestampMs > YOUTUBE_SEEK_TIMEOUT_MS;
}

export interface YouTubeSeekLatchResult {
  state: YouTubeClockState;
  /** True while a stale pre-seek sample must be ignored. */
  latched: boolean;
  /** True when the latch released because YouTube caught up (< 1.5s of target). */
  caughtUp: boolean;
  /** True when the latch released through the 600ms safety timeout. */
  timedOut: boolean;
}

/**
 * In-flight seek latch (anti-reversion guard).
 *
 * After a seek, samples still reporting a pre-seek timestamp are ignored so the
 * clock never rubberbands back to the old position. The latch releases when
 * YouTube's clock is within 1.5s of the target, or after the 600ms safety
 * timeout, at which point YouTube's timestamp becomes authoritative again.
 */
export function evaluateYouTubeSeekLatch(
  state: YouTubeClockState,
  rawYtTime: number,
  nowMs: number,
): YouTubeSeekLatchResult {
  if (state.pendingSeekTarget === null) {
    return { state, latched: false, caughtUp: false, timedOut: false };
  }

  const isClose =
    typeof rawYtTime === 'number' &&
    Number.isFinite(rawYtTime) &&
    Math.abs(rawYtTime - state.pendingSeekTarget) < YOUTUBE_SEEK_CATCHUP_SEC;
  const isTimedOut = nowMs - state.pendingSeekTimestampMs > YOUTUBE_SEEK_TIMEOUT_MS;

  if (!isClose && !isTimedOut) {
    return { state, latched: true, caughtUp: false, timedOut: false };
  }

  const released: YouTubeClockState = {
    ...state,
    pendingSeekTarget: null,
    driftRateScale: 1.0,
  };
  if (typeof rawYtTime === 'number' && Number.isFinite(rawYtTime)) {
    released.lastPolledYtTime = rawYtTime;
    released.anchorVideoTimeSec = rawYtTime;
    released.anchorPerfTimeMs = nowMs;
  }
  return {
    state: released,
    latched: false,
    caughtUp: isClose,
    timedOut: isTimedOut && !isClose,
  };
}

/**
 * Arms a seek: the anchor moves synchronously to the target (0ms scrub latency)
 * and the anti-reversion latch is armed for the asynchronous seekTo dispatch.
 */
export function beginYouTubeSeek(
  state: YouTubeClockState,
  targetSec: number,
  nowMs: number,
): YouTubeClockState {
  return {
    ...state,
    anchorVideoTimeSec: targetSec,
    lastPolledYtTime: targetSec,
    anchorPerfTimeMs: nowMs,
    driftRateScale: 1.0,
    pendingSeekTarget: targetSec,
    pendingSeekTimestampMs: nowMs,
  };
}

export interface YouTubeClockSampleResult {
  state: YouTubeClockState;
  timeSec: number;
  latched: boolean;
  reanchored: boolean;
  snapped: boolean;
}

/**
 * Consumes one polled YouTube timestamp and returns the authoritative clock
 * time for this frame. This is the whole 'getCurrentTime' hot path, expressed
 * as a pure function over the clock state.
 */
export function applyYouTubeClockSample(
  state: YouTubeClockState,
  rawYtTime: number,
  nowMs: number,
  durationSec: number,
): YouTubeClockSampleResult {
  let next = state;
  let latched = false;
  let reanchored = false;
  let snapped = false;

  // 1. In-flight seek latch: ignore stale pre-seek timestamps.
  if (next.pendingSeekTarget !== null) {
    const latch = evaluateYouTubeSeekLatch(next, rawYtTime, nowMs);
    next = latch.state;
    latched = latch.latched;
    if (latched) {
      return {
        state: next,
        timeSec: extrapolateYouTubeClock(next, nowMs, durationSec),
        latched: true,
        reanchored: false,
        snapped: false,
      };
    }
  }

  // 2. Reconcile a genuinely new polled sample.
  const isFiniteSample =
    typeof rawYtTime === 'number' && Number.isFinite(rawYtTime);
  if (
    isFiniteSample &&
    Math.abs(rawYtTime - next.lastPolledYtTime) > YOUTUBE_CLOCK_SAMPLE_EPSILON_SEC
  ) {
    next = { ...next, lastPolledYtTime: rawYtTime };
    if (!next.playing || next.buffering) {
      next = {
        ...next,
        anchorVideoTimeSec: rawYtTime,
        anchorPerfTimeMs: nowMs,
        driftRateScale: 1.0,
      };
      reanchored = true;
    } else {
      const reconciled = reconcileYouTubeClockSample({
        state: next,
        rawYtTime,
        nowMs,
        durationSec,
      });
      next = reconciled.state;
      reanchored = reconciled.reanchored;
      snapped = reconciled.snapped;
    }
  }

  // 3. Frame-accurate extrapolation for this frame.
  return {
    state: next,
    timeSec: extrapolateYouTubeClock(next, nowMs, durationSec),
    latched,
    reanchored,
    snapped,
  };
}
