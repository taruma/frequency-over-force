import { describe, expect, it } from 'vitest';
import {
  applyYouTubeClockSample,
  beginYouTubeSeek,
  createYouTubeClockState,
  evaluateYouTubeSeekLatch,
  extrapolateYouTubeClock,
  isYouTubeSeekSettled,
  reconcileYouTubeClockSample,
  YOUTUBE_DRIFT_DEADBAND_SEC,
  YOUTUBE_DRIFT_SOFT_MAX_SEC,
  YOUTUBE_MAX_SILENT_EXTRAPOLATION_SEC,
  YOUTUBE_SEEK_CATCHUP_SEC,
  YOUTUBE_SEEK_TIMEOUT_MS,
  type YouTubeClockState,
} from '../src/media/youtubeClockMath';

const DURATION = 68.5;

function playingState(overrides: Partial<YouTubeClockState> = {}): YouTubeClockState {
  return createYouTubeClockState({
    anchorVideoTimeSec: 0,
    anchorPerfTimeMs: 0,
    lastPolledYtTime: 0,
    playing: true,
    buffering: false,
    playbackRate: 1,
    driftRateScale: 1,
    ...overrides,
  });
}

describe('60fps extrapolation math', () => {
  it('advances the anchor by elapsed wall time times playback rate', () => {
    const state = playingState({
      anchorVideoTimeSec: 10,
      anchorPerfTimeMs: 1000,
      lastPolledYtTime: 10,
    });
    expect(extrapolateYouTubeClock(state, 1500, DURATION)).toBeCloseTo(10.5, 9);
    // 1s of silence is already past the 0.75 * rate cap.
    expect(extrapolateYouTubeClock(state, 2000, DURATION)).toBeCloseTo(10.75, 9);
  });

  it('applies the playback rate and the drift rate scale together', () => {
    const state = playingState({
      anchorVideoTimeSec: 10,
      anchorPerfTimeMs: 0,
      lastPolledYtTime: 10,
      playbackRate: 2,
      driftRateScale: 0.5,
    });
    expect(extrapolateYouTubeClock(state, 1000, DURATION)).toBeCloseTo(11, 9);
  });

  it('caps silent extrapolation at lastPolledYtTime + 0.75 * playbackRate', () => {
    const state = playingState({
      anchorVideoTimeSec: 10,
      anchorPerfTimeMs: 0,
      lastPolledYtTime: 10,
    });
    // 10s of silence would naively extrapolate to 20s.
    expect(extrapolateYouTubeClock(state, 10000, DURATION)).toBeCloseTo(
      10 + YOUTUBE_MAX_SILENT_EXTRAPOLATION_SEC,
      9,
    );
  });

  it('scales the cap with the playback rate', () => {
    const state = playingState({
      anchorVideoTimeSec: 10,
      anchorPerfTimeMs: 0,
      lastPolledYtTime: 10,
      playbackRate: 2,
    });
    expect(extrapolateYouTubeClock(state, 10000, DURATION)).toBeCloseTo(
      10 + YOUTUBE_MAX_SILENT_EXTRAPOLATION_SEC * 2,
      9,
    );
  });

  it('freezes the extrapolation while paused or buffering', () => {
    const paused = playingState({
      anchorVideoTimeSec: 10,
      anchorPerfTimeMs: 0,
      playing: false,
    });
    expect(extrapolateYouTubeClock(paused, 5000, DURATION)).toBe(10);

    const buffering = playingState({
      anchorVideoTimeSec: 10,
      anchorPerfTimeMs: 0,
      buffering: true,
    });
    expect(extrapolateYouTubeClock(buffering, 5000, DURATION)).toBe(10);
  });

  it('clamps the extrapolation into [0, duration]', () => {
    const state = playingState({
      anchorVideoTimeSec: 68.4,
      anchorPerfTimeMs: 0,
      lastPolledYtTime: 68.4,
    });
    expect(extrapolateYouTubeClock(state, 10000, DURATION)).toBe(DURATION);
  });
});

describe('drift reconciliation bands', () => {
  it('leaves the extrapolation untouched inside the 25ms deadband', () => {
    const state = playingState({
      anchorVideoTimeSec: 0.025,
      anchorPerfTimeMs: 0,
      lastPolledYtTime: 0.025,
    });
    // Exactly 25ms of drift (0.05 - 0.025 is exact in binary floating point).
    const result = reconcileYouTubeClockSample({
      state,
      rawYtTime: 0.05,
      nowMs: 0,
      durationSec: DURATION,
    });
    expect(result.driftBand).toBe('deadband');
    expect(result.snapped).toBe(false);
    expect(result.reanchored).toBe(false);
    expect(result.state).toBe(state);
    expect(extrapolateYouTubeClock(result.state, 0, DURATION)).toBe(0.025);
  });

  it('re-anchors and releases the rate trim inside the deadband without moving the extrapolation', () => {
    const state = playingState({
      anchorVideoTimeSec: 0.025,
      anchorPerfTimeMs: 0,
      lastPolledYtTime: 0.025,
      driftRateScale: 0.9,
    });
    const result = reconcileYouTubeClockSample({
      state,
      rawYtTime: 0.05,
      nowMs: 0,
      durationSec: DURATION,
    });
    expect(result.driftBand).toBe('deadband');
    expect(result.reanchored).toBe(true);
    expect(result.state.driftRateScale).toBe(1);
    expect(extrapolateYouTubeClock(result.state, 0, DURATION)).toBe(0.025);
  });

  it('soft-reconciles drift just above the 25ms deadband', () => {
    const state = playingState({
      anchorVideoTimeSec: 0.025,
      anchorPerfTimeMs: 0,
      lastPolledYtTime: 0.025,
    });
    const result = reconcileYouTubeClockSample({
      state,
      rawYtTime: 0.0500000001,
      nowMs: 0,
      durationSec: DURATION,
    });
    expect(result.driftBand).toBe('soft');
    expect(result.snapped).toBe(false);
    expect(result.reanchored).toBe(true);
    expect(result.state.anchorVideoTimeSec).toBeCloseTo(0.025, 9);
    expect(result.state.driftRateScale).toBeGreaterThan(1);
  });

  it('soft-reconciles drift at the exact 250ms boundary', () => {
    const state = playingState({
      anchorVideoTimeSec: 0.25,
      anchorPerfTimeMs: 0,
      lastPolledYtTime: 0.25,
    });
    const result = reconcileYouTubeClockSample({
      state,
      rawYtTime: 0.5,
      nowMs: 0,
      durationSec: DURATION,
    });
    expect(result.driftBand).toBe('soft');
    expect(result.snapped).toBe(false);
    expect(result.state.driftRateScale).toBeCloseTo(1.15, 9);
  });

  it('trims the playback rate proportionally inside the soft band', () => {
    const state = playingState({
      anchorVideoTimeSec: 10,
      anchorPerfTimeMs: 0,
      lastPolledYtTime: 10,
    });
    const ahead = reconcileYouTubeClockSample({
      state,
      rawYtTime: 10.1,
      nowMs: 0,
      durationSec: DURATION,
    });
    expect(ahead.driftBand).toBe('soft');
    expect(ahead.state.driftRateScale).toBeCloseTo(1.08, 9);

    const behind = reconcileYouTubeClockSample({
      state,
      rawYtTime: 9.9,
      nowMs: 0,
      durationSec: DURATION,
    });
    expect(behind.driftBand).toBe('soft');
    expect(behind.state.driftRateScale).toBeCloseTo(0.92, 9);
  });

  it('clamps the soft-band rate trim into [0.85, 1.15]', () => {
    const state = playingState({
      anchorVideoTimeSec: 0.25,
      anchorPerfTimeMs: 0,
      lastPolledYtTime: 0.25,
    });
    const behind = reconcileYouTubeClockSample({
      state,
      rawYtTime: 0,
      nowMs: 0,
      durationSec: DURATION,
    });
    expect(behind.driftBand).toBe('soft');
    expect(behind.state.driftRateScale).toBeCloseTo(0.85, 9);
  });

  it('snaps to the authoritative timestamp beyond the 250ms soft band', () => {
    const state = playingState({
      anchorVideoTimeSec: 10,
      anchorPerfTimeMs: 0,
      lastPolledYtTime: 10,
    });
    const result = reconcileYouTubeClockSample({
      state,
      rawYtTime: 10.5,
      nowMs: 0,
      durationSec: DURATION,
    });
    expect(result.driftBand).toBe('snap');
    expect(result.snapped).toBe(true);
    expect(result.state.anchorVideoTimeSec).toBe(10.5);
    expect(result.state.driftRateScale).toBe(1);
  });

  it('snaps on drift just above the exact 250ms boundary', () => {
    const state = playingState({
      anchorVideoTimeSec: 0.25,
      anchorPerfTimeMs: 0,
      lastPolledYtTime: 0.25,
    });
    const result = reconcileYouTubeClockSample({
      state,
      rawYtTime: 0.500001,
      nowMs: 0,
      durationSec: DURATION,
    });
    expect(result.driftBand).toBe('snap');
    expect(result.snapped).toBe(true);
    expect(result.state.anchorVideoTimeSec).toBe(0.500001);
  });

  it('exposes the documented band constants', () => {
    expect(YOUTUBE_DRIFT_DEADBAND_SEC).toBe(0.025);
    expect(YOUTUBE_DRIFT_SOFT_MAX_SEC).toBe(0.25);
    expect(YOUTUBE_MAX_SILENT_EXTRAPOLATION_SEC).toBe(0.75);
    expect(YOUTUBE_SEEK_CATCHUP_SEC).toBe(1.5);
    expect(YOUTUBE_SEEK_TIMEOUT_MS).toBe(600);
  });
});

describe('in-flight seek latch (anti-reversion guard)', () => {
  it('arms the latch on seek and moves the anchor synchronously', () => {
    const state = playingState({ anchorVideoTimeSec: 5, lastPolledYtTime: 5 });
    const seeked = beginYouTubeSeek(state, 30, 1000);
    expect(seeked.anchorVideoTimeSec).toBe(30);
    expect(seeked.lastPolledYtTime).toBe(30);
    expect(seeked.pendingSeekTarget).toBe(30);
    expect(seeked.pendingSeekTimestampMs).toBe(1000);
  });

  it('ignores stale pre-seek samples instead of rubberbanding back', () => {
    const seeked = beginYouTubeSeek(playingState(), 30, 1000);
    const latch = evaluateYouTubeSeekLatch(seeked, 5, 1000);
    expect(latch.latched).toBe(true);
    expect(latch.state.pendingSeekTarget).toBe(30);
    expect(latch.state.anchorVideoTimeSec).toBe(30);
  });

  it('never reports the pre-seek time while the latch is held', () => {
    const seeked = beginYouTubeSeek(playingState(), 30, 1000);
    const first = applyYouTubeClockSample(seeked, 5, 1000, DURATION);
    expect(first.latched).toBe(true);
    expect(first.timeSec).toBe(30);

    // 400ms later the stale sample is still ignored (no rubberband).
    const later = applyYouTubeClockSample(seeked, 5, 1400, DURATION);
    expect(later.latched).toBe(true);
    expect(later.timeSec).toBeCloseTo(30.4, 9);
    expect(later.timeSec).not.toBeCloseTo(5, 3);
  });

  it('releases the latch once YouTube is within 1.5s of the target', () => {
    const seeked = beginYouTubeSeek(playingState(), 30, 1000);
    const latch = evaluateYouTubeSeekLatch(seeked, 30.2, 1200);
    expect(latch.latched).toBe(false);
    expect(latch.caughtUp).toBe(true);
    expect(latch.timedOut).toBe(false);
    expect(latch.state.pendingSeekTarget).toBeNull();
    expect(latch.state.anchorVideoTimeSec).toBe(30.2);
  });

  it('keeps latching just outside the 1.5s catch-up window', () => {
    const seeked = beginYouTubeSeek(playingState(), 30, 1000);
    // Exactly 1.5s away is not "within 1.5s".
    expect(evaluateYouTubeSeekLatch(seeked, 31.5, 1100).latched).toBe(true);
    expect(evaluateYouTubeSeekLatch(seeked, 31.4, 1100).caughtUp).toBe(true);
  });

  it('releases the latch through the 600ms safety timeout', () => {
    const seeked = beginYouTubeSeek(playingState(), 30, 1000);
    const stillLatched = evaluateYouTubeSeekLatch(seeked, 5, 1600);
    expect(stillLatched.latched).toBe(true);

    const timedOut = evaluateYouTubeSeekLatch(seeked, 5, 1601);
    expect(timedOut.latched).toBe(false);
    expect(timedOut.timedOut).toBe(true);
    expect(timedOut.caughtUp).toBe(false);
    expect(timedOut.state.pendingSeekTarget).toBeNull();
  });

  it('adopts the authoritative YouTube timestamp once the latch releases', () => {
    const seeked = beginYouTubeSeek(playingState(), 30, 1000);
    const released = applyYouTubeClockSample(seeked, 30.1, 1200, DURATION);
    expect(released.latched).toBe(false);
    expect(released.timeSec).toBeCloseTo(30.1, 9);
    expect(released.state.pendingSeekTarget).toBeNull();
  });

  it('reports the seek as settled only after catch-up or timeout', () => {
    const seeked = beginYouTubeSeek(playingState(), 30, 1000);
    expect(isYouTubeSeekSettled(seeked, 5, 1000)).toBe(false);
    expect(isYouTubeSeekSettled(seeked, 30.1, 1000)).toBe(true);
    expect(isYouTubeSeekSettled(seeked, 5, 1601)).toBe(true);
    expect(isYouTubeSeekSettled(createYouTubeClockState(), 0, 0)).toBe(true);
  });
});
