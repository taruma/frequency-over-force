// Adapted from stageflow/stageplay src/media/youtubeMediaDriver.ts (read-only reference).
// All clock math is delegated to the pure ./youtubeClockMath module; this file
// only adapts the YouTube IFrame Player API to the MediaClockDriver contract.

import type {
  MediaClockDriver,
  MediaClockStateCallbacks,
} from './mediaTypes';
import {
  applyYouTubeClockSample,
  beginYouTubeSeek,
  createYouTubeClockState,
  extrapolateYouTubeClock,
  isYouTubeSeekSettled,
  type YouTubeClockState,
} from './youtubeClockMath';

/** YouTube IFrame Player API player states. */
export const YT_PLAYER_STATE = {
  UNSTARTED: -1,
  ENDED: 0,
  PLAYING: 1,
  PAUSED: 2,
  BUFFERING: 3,
  CUED: 5,
} as const;

/** YouTube IFrame API error codes, mapped to text the HUD can show. */
export const YOUTUBE_ERROR_MESSAGES: Readonly<Record<number, string>> = {
  2: 'The video ID is invalid.',
  5: 'The HTML5 player could not play this video.',
  100: 'The video was not found or was removed.',
  101: 'The owner does not allow this video to be embedded.',
  150: 'The owner does not allow this video to be embedded.',
  153: 'The player configuration is invalid for this page (missing referrer or origin).',
};

/** Human-readable explanation for a YouTube player error code. */
export function describeYouTubeError(code: number): string {
  return YOUTUBE_ERROR_MESSAGES[code] ?? 'The player reported an unknown error.';
}

/** The subset of the YouTube player instance this driver relies on. */
export interface YouTubePlayerHandle {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlaybackRate(): number;
  setPlaybackRate(suggestedRate: number): void;
  mute(): void;
  unMute(): void;
  isMuted(): boolean;
  destroy(): void;
}

export interface YouTubePlayerFactoryParams {
  /** Caller-provided container the player should be mounted into. */
  container: HTMLElement;
  videoId: string;
  onReady: () => void;
  onStateChange: (state: number) => void;
  onPlaybackRateChange: (rate: number) => void;
  onError: (code: number) => void;
}

/**
 * Injectable player factory. Supplying one bypasses the iframe API entirely,
 * which is how the driver is exercised in tests without a network or iframe.
 */
export type YouTubePlayerFactory = (
  params: YouTubePlayerFactoryParams,
) => YouTubePlayerHandle;

export interface YouTubeMediaDriverOptions {
  /** Overrides the real YouTube IFrame player mount. */
  createPlayer?: YouTubePlayerFactory;
  /** Overrides the performance.now() source (tests / deterministic stepping). */
  now?: () => number;
}

interface YTWindow extends Window {
  YT?: {
    Player: new (
      container: HTMLElement,
      options: {
        videoId: string;
        width?: string | number;
        height?: string | number;
        playerVars?: Record<string, string | number>;
        events?: {
          onReady?: () => void;
          onStateChange?: (event: { data: number }) => void;
          onPlaybackRateChange?: (event: { data: number }) => void;
          onError?: (event: { data: number }) => void;
        };
      },
    ) => YouTubePlayerHandle;
  };
  onYouTubeIframeAPIReady?: () => void;
}

let ytApiPromise: Promise<void> | null = null;

/**
 * Loads https://www.youtube.com/iframe_api exactly once per document.
 * Resolves once the API is available; rejects outside a browser environment.
 */
function ensureYouTubeIframeApi(): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(
      new Error('The YouTube IFrame Player API requires a browser environment.'),
    );
  }
  const win = window as YTWindow;
  if (win.YT && win.YT.Player) {
    return Promise.resolve();
  }
  if (ytApiPromise) {
    return ytApiPromise;
  }

  ytApiPromise = new Promise<void>((resolve) => {
    const prevCallback = win.onYouTubeIframeAPIReady;
    win.onYouTubeIframeAPIReady = () => {
      prevCallback?.();
      resolve();
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    document.head.appendChild(script);
  });

  return ytApiPromise;
}

/** Mounts the real chromeless YouTube player into the caller container. */
function createDefaultYouTubePlayer(
  params: YouTubePlayerFactoryParams,
): YouTubePlayerHandle {
  const win = window as YTWindow;
  if (!win.YT || !win.YT.Player) {
    throw new Error('The YouTube IFrame Player API is unavailable.');
  }

  const mountTarget = document.createElement('div');
  params.container.innerHTML = '';
  params.container.appendChild(mountTarget);

  const origin =
    typeof window.location?.origin === 'string' &&
    window.location.origin.startsWith('http')
      ? window.location.origin
      : undefined;

  return new win.YT.Player(mountTarget, {
    videoId: params.videoId,
    width: '100%',
    height: '100%',
    playerVars: {
      autoplay: 0,
      controls: 0,
      disablekb: 1,
      modestbranding: 1,
      rel: 0,
      playsinline: 1,
      iv_load_policy: 3,
      ...(origin ? { origin } : {}),
    },
    events: {
      onReady: () => params.onReady(),
      onStateChange: (ev) => params.onStateChange(ev.data),
      onPlaybackRateChange: (ev) => params.onPlaybackRateChange(Number(ev.data)),
      onError: (ev) => params.onError(Number(ev.data)),
    },
  });
}

/**
 * YouTube implementation of the unified MediaClockDriver.
 *
 * Solves the iframe postMessage polling latency with high-resolution clock
 * extrapolation plus soft drift reconciliation, so the 3D stage, the timeline
 * playhead and the script all advance at a locked 60fps.
 */
export class YouTubeMediaDriver implements MediaClockDriver {
  public readonly kind = 'youtube' as const;

  private readonly container: HTMLElement;
  private readonly videoId: string;
  private readonly options: YouTubeMediaDriverOptions;
  private readonly callbacks: MediaClockStateCallbacks;

  private player: YouTubePlayerHandle | null = null;
  private ready = false;
  private muted = false;
  private fallbackDurationSec: number;
  private destroyed = false;
  private clock: YouTubeClockState;

  constructor(
    containerElement: HTMLElement,
    videoId: string,
    fallbackDurationSec: number,
    callbacks: MediaClockStateCallbacks = {},
    options: YouTubeMediaDriverOptions = {},
  ) {
    this.container = containerElement;
    this.videoId = videoId;
    this.fallbackDurationSec = Math.max(0.1, fallbackDurationSec);
    this.callbacks = callbacks;
    this.options = options;
    this.clock = createYouTubeClockState({ anchorPerfTimeMs: this.nowMs() });

    if (options.createPlayer) {
      // Injected factory: mounted synchronously, no iframe and no network.
      this.mountPlayer(options.createPlayer);
    } else {
      ensureYouTubeIframeApi()
        .then(() => {
          if (this.destroyed) return;
          this.mountPlayer(createDefaultYouTubePlayer);
        })
        .catch(() => {
          // Offline / headless: the driver simply stays unready.
        });
    }
  }

  private nowMs(): number {
    return this.options.now ? this.options.now() : performance.now();
  }

  private mountPlayer(factory: YouTubePlayerFactory): void {
    if (this.destroyed) return;
    try {
      this.player = factory({
        container: this.container,
        videoId: this.videoId,
        onReady: () => this.handleReady(),
        onStateChange: (state) => this.handleStateChange(state),
        onPlaybackRateChange: (rate) => this.handleRateChange(rate),
        onError: (code) => this.handleError(code),
      });
    } catch {
      this.player = null;
    }
  }

  private handleReady(): void {
    if (this.destroyed) return;
    this.ready = true;
    const dur = this.getDuration();
    if (dur > 0) {
      this.callbacks.onDurationChange?.(dur);
    }
    this.callbacks.onReady?.();
  }

  private handleStateChange(state: number): void {
    if (this.destroyed || !this.player) return;
    const now = this.nowMs();

    if (state === YT_PLAYER_STATE.PLAYING) {
      this.clock = {
        ...this.clock,
        playing: true,
        buffering: false,
        driftRateScale: 1.0,
      };
      const rawT = this.player.getCurrentTime() || 0;
      if (isYouTubeSeekSettled(this.clock, rawT, now)) {
        this.clock = {
          ...this.clock,
          pendingSeekTarget: null,
          lastPolledYtTime: rawT,
          anchorVideoTimeSec: rawT,
          anchorPerfTimeMs: now,
        };
      }
      this.callbacks.onPlayStateChange?.(true);
      return;
    }

    if (state === YT_PLAYER_STATE.PAUSED) {
      this.clock = {
        ...this.clock,
        playing: false,
        buffering: false,
        driftRateScale: 1.0,
      };
      const polledTime = this.player.getCurrentTime();
      const rawT =
        typeof polledTime === 'number' && Number.isFinite(polledTime)
          ? polledTime
          : this.clock.anchorVideoTimeSec;
      const settled = isYouTubeSeekSettled(this.clock, rawT, now);
      if (settled) {
        this.clock = {
          ...this.clock,
          pendingSeekTarget: null,
          lastPolledYtTime: rawT,
          anchorVideoTimeSec: rawT,
          anchorPerfTimeMs: now,
        };
      }
      this.callbacks.onPlayStateChange?.(false);
      if (settled) {
        this.callbacks.onSeekSettled?.();
      }
      return;
    }

    if (state === YT_PLAYER_STATE.BUFFERING) {
      // Freeze the extrapolation in sync with the stalled video, without
      // flipping the play state (no Play button flicker).
      if (this.clock.pendingSeekTarget === null) {
        const frozen = extrapolateYouTubeClock(
          this.clock,
          now,
          this.getDuration(),
        );
        this.clock = {
          ...this.clock,
          anchorVideoTimeSec: frozen,
          anchorPerfTimeMs: now,
        };
      }
      this.clock = { ...this.clock, buffering: true, driftRateScale: 1.0 };
      return;
    }

    if (state === YT_PLAYER_STATE.CUED) {
      this.clock = { ...this.clock, buffering: false, driftRateScale: 1.0 };
      return;
    }

    if (state === YT_PLAYER_STATE.ENDED) {
      this.clock = {
        ...this.clock,
        playing: false,
        buffering: false,
        driftRateScale: 1.0,
        pendingSeekTarget: null,
        anchorVideoTimeSec: this.getDuration(),
      };
      this.callbacks.onPlayStateChange?.(false);
      this.callbacks.onEnded?.();
    }
  }

  /** A player error means nothing is playing; never let the HUD claim otherwise. */
  private handleError(code: number): void {
    if (this.destroyed) return;
    this.clock = {
      ...this.clock,
      playing: false,
      buffering: false,
      driftRateScale: 1.0,
    };
    this.callbacks.onPlayStateChange?.(false);
    this.callbacks.onError?.({ code, message: describeYouTubeError(code) });
  }

  private handleRateChange(rate: number): void {
    if (this.destroyed) return;
    const newRate = Number(rate) || 1.0;
    this.clock = {
      ...this.clock,
      anchorVideoTimeSec: this.getCurrentTime(),
      anchorPerfTimeMs: this.nowMs(),
      playbackRate: newRate,
      driftRateScale: 1.0,
    };
    this.callbacks.onRateChange?.(newRate);
  }

  public isReady(): boolean {
    return this.ready;
  }

  public isPlaying(): boolean {
    return this.clock.playing;
  }

  public getCurrentTime(): number {
    if (!this.ready || !this.player) {
      return Math.max(
        0,
        Math.min(this.getDuration(), this.clock.anchorVideoTimeSec),
      );
    }

    const rawYtTime = this.player.getCurrentTime();
    const now = this.nowMs();
    const duration = this.getDuration();
    const sample = applyYouTubeClockSample(
      this.clock,
      rawYtTime,
      now,
      duration,
    );
    this.clock = sample.state;
    return sample.timeSec;
  }

  public getDuration(): number {
    if (this.ready && this.player) {
      const d = this.player.getDuration();
      if (typeof d === 'number' && Number.isFinite(d) && d > 0) {
        return d;
      }
    }
    return this.fallbackDurationSec;
  }

  public setDuration(durationSec: number): void {
    this.fallbackDurationSec = Math.max(0.1, durationSec);
  }

  public getPlaybackRate(): number {
    return this.clock.playbackRate;
  }

  public isMuted(): boolean {
    if (this.ready && this.player) {
      return this.player.isMuted();
    }
    return this.muted;
  }

  public async play(): Promise<void> {
    if (this.ready && this.player) {
      this.clock = {
        ...this.clock,
        buffering: false,
        driftRateScale: 1.0,
        anchorPerfTimeMs: this.nowMs(),
      };
      this.player.playVideo();
    }
  }

  public pause(): void {
    if (this.ready && this.player) {
      this.clock = {
        ...this.clock,
        anchorVideoTimeSec: this.getCurrentTime(),
        playing: false,
        buffering: false,
        driftRateScale: 1.0,
        anchorPerfTimeMs: this.nowMs(),
      };
      this.player.pauseVideo();
      this.callbacks.onPlayStateChange?.(false);
    }
  }

  public seek(timeSec: number): void {
    const clamped = Math.max(0, Math.min(this.getDuration(), timeSec));
    const now = this.nowMs();
    // Synchronous optimistic anchoring: the anchor moves before seekTo is
    // dispatched, giving 0ms scrub latency.
    this.clock = beginYouTubeSeek(this.clock, clamped, now);
    if (this.ready && this.player) {
      this.player.seekTo(clamped, true);
    }
  }

  public setPlaybackRate(rate: number): void {
    const safeRate = Math.max(0.25, Math.min(2.0, rate));
    this.clock = {
      ...this.clock,
      anchorVideoTimeSec: this.getCurrentTime(),
      anchorPerfTimeMs: this.nowMs(),
      playbackRate: safeRate,
      driftRateScale: 1.0,
    };
    if (this.ready && this.player) {
      this.player.setPlaybackRate(safeRate);
    }
    this.callbacks.onRateChange?.(safeRate);
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ready && this.player) {
      if (muted) {
        this.player.mute();
      } else {
        this.player.unMute();
      }
    }
  }

  public destroy(): void {
    this.destroyed = true;
    this.clock = {
      ...this.clock,
      playing: false,
      buffering: false,
      pendingSeekTarget: null,
    };
    if (this.player) {
      try {
        this.player.destroy();
      } catch {
        // Ignore iframe teardown errors
      }
      this.player = null;
    }
    this.ready = false;
  }
}
