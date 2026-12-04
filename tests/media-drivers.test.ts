import { describe, expect, it } from 'vitest';
import {
  classifyMediaSource,
  extractYouTubeId,
  type MediaClockStateCallbacks,
  type MediaPlayerError,
} from '../src/media/mediaTypes';
import { ProceduralMediaDriver } from '../src/media/proceduralMediaDriver';
import {
  YT_PLAYER_STATE,
  YouTubeMediaDriver,
  describeYouTubeError,
  type YouTubePlayerFactory,
  type YouTubePlayerFactoryParams,
  type YouTubePlayerHandle,
} from '../src/media/youtubeMediaDriver';

const FILM_DURATION_SEC = 68.5;

interface FakeYouTubePlayer extends YouTubePlayerHandle {
  time: number;
  duration: number;
  muted: boolean;
  playbackRate: number;
  seekTargets: number[];
  emitState: (state: number) => void;
  emitReady: () => void;
  emitRate: (rate: number) => void;
  emitError: (code: number) => void;
}

function createFakePlayer(duration: number = FILM_DURATION_SEC): {
  player: FakeYouTubePlayer;
  factory: YouTubePlayerFactory;
  mountCount: () => number;
} {
  let params: YouTubePlayerFactoryParams | null = null;
  let mounts = 0;

  const player: FakeYouTubePlayer = {
    time: 0,
    duration,
    muted: false,
    playbackRate: 1,
    seekTargets: [],
    emitState: (state: number) => params?.onStateChange(state),
    emitReady: () => params?.onReady(),
    emitRate: (rate: number) => params?.onPlaybackRateChange(rate),
    emitError: (code: number) => params?.onError(code),
    playVideo: () => {},
    pauseVideo: () => {},
    seekTo: (seconds: number) => {
      player.seekTargets.push(seconds);
    },
    getCurrentTime: () => player.time,
    getDuration: () => player.duration,
    getPlaybackRate: () => player.playbackRate,
    setPlaybackRate: (rate: number) => {
      player.playbackRate = rate;
    },
    mute: () => {
      player.muted = true;
    },
    unMute: () => {
      player.muted = false;
    },
    isMuted: () => player.muted,
    destroy: () => {},
  };

  const factory: YouTubePlayerFactory = (p) => {
    mounts += 1;
    params = p;
    // The real IFrame player signals readiness once it is mounted.
    p.onReady();
    return player;
  };

  return { player, factory, mountCount: () => mounts };
}

describe('classifyMediaSource', () => {
  it('detects the film URL forms and bare IDs as youtube', () => {
    expect(classifyMediaSource('https://www.youtube.com/watch?v=9yeuOPMfxPY').kind).toBe(
      'youtube',
    );
    expect(classifyMediaSource('https://youtu.be/9yeuOPMfxPY').kind).toBe('youtube');
    expect(classifyMediaSource('https://www.youtube.com/embed/9yeuOPMfxPY').kind).toBe(
      'youtube',
    );
    expect(classifyMediaSource('https://www.youtube.com/shorts/9yeuOPMfxPY').kind).toBe(
      'youtube',
    );
    expect(classifyMediaSource('9yeuOPMfxPY').kind).toBe('youtube');
    expect(classifyMediaSource('9yeuOPMfxPY').youtubeId).toBe('9yeuOPMfxPY');
    expect(extractYouTubeId('https://www.youtube.com/watch?v=9yeuOPMfxPY')).toBe(
      '9yeuOPMfxPY',
    );
  });

  it('falls back to procedural for everything else', () => {
    expect(classifyMediaSource('procedural://demo').kind).toBe('procedural');
    expect(classifyMediaSource('').kind).toBe('procedural');
    expect(classifyMediaSource('   ').kind).toBe('procedural');
    expect(classifyMediaSource('https://example.com/clip.mp4').kind).toBe('procedural');
    expect(extractYouTubeId('')).toBeNull();
    expect(extractYouTubeId('not-a-youtube-id')).toBeNull();
  });
});

describe('ProceduralMediaDriver', () => {
  it('reports readiness, duration and the initial state', () => {
    const driver = new ProceduralMediaDriver(FILM_DURATION_SEC);
    expect(driver.kind).toBe('procedural');
    expect(driver.isReady()).toBe(true);
    expect(driver.isPlaying()).toBe(false);
    expect(driver.getDuration()).toBe(FILM_DURATION_SEC);
    expect(driver.getCurrentTime()).toBe(0);
    expect(driver.getPlaybackRate()).toBe(1);
    expect(driver.isMuted()).toBe(false);
  });

  it('plays, pauses and advances from the injected clock', async () => {
    let nowMs = 0;
    const playStates: boolean[] = [];
    const driver = new ProceduralMediaDriver(
      FILM_DURATION_SEC,
      { onPlayStateChange: (playing) => playStates.push(playing) },
      { now: () => nowMs },
    );

    driver.seek(10);
    expect(driver.getCurrentTime()).toBe(10);

    await driver.play();
    expect(driver.isPlaying()).toBe(true);
    expect(playStates).toEqual([true]);

    nowMs += 1000;
    expect(driver.getCurrentTime()).toBeCloseTo(11, 9);

    driver.pause();
    expect(driver.isPlaying()).toBe(false);
    expect(driver.getCurrentTime()).toBeCloseTo(11, 9);
    expect(playStates).toEqual([true, false]);

    nowMs += 1000;
    expect(driver.getCurrentTime()).toBeCloseTo(11, 9);
  });

  it('honours the playback rate and the mute flag', async () => {
    let nowMs = 0;
    const rates: number[] = [];
    const driver = new ProceduralMediaDriver(
      FILM_DURATION_SEC,
      { onRateChange: (rate) => rates.push(rate) },
      { now: () => nowMs },
    );

    driver.seek(0);
    await driver.play();
    driver.setPlaybackRate(2);
    expect(driver.getPlaybackRate()).toBe(2);
    expect(rates).toEqual([2]);
    nowMs += 1000;
    expect(driver.getCurrentTime()).toBeCloseTo(2, 9);

    driver.setPlaybackRate(9);
    expect(driver.getPlaybackRate()).toBe(2);
    driver.setPlaybackRate(0.01);
    expect(driver.getPlaybackRate()).toBe(0.25);

    driver.setMuted(true);
    expect(driver.isMuted()).toBe(true);
    driver.setMuted(false);
    expect(driver.isMuted()).toBe(false);
  });

  it('clamps at the end of the timeline and signals the end', async () => {
    let nowMs = 0;
    let ended = 0;
    const playStates: boolean[] = [];
    const driver = new ProceduralMediaDriver(
      FILM_DURATION_SEC,
      {
        onEnded: () => {
          ended += 1;
        },
        onPlayStateChange: (playing) => playStates.push(playing),
      },
      { now: () => nowMs },
    );

    driver.seek(FILM_DURATION_SEC - 0.05);
    await driver.play();
    nowMs += 200;

    expect(driver.getCurrentTime()).toBe(FILM_DURATION_SEC);
    expect(driver.isPlaying()).toBe(false);
    expect(ended).toBe(1);
    expect(playStates).toEqual([true, false]);
  });

  it('clamps seeks into [0, duration]', () => {
    const driver = new ProceduralMediaDriver(FILM_DURATION_SEC);
    driver.seek(-5);
    expect(driver.getCurrentTime()).toBe(0);
    driver.seek(999);
    expect(driver.getCurrentTime()).toBe(FILM_DURATION_SEC);
  });
});

describe('YouTubeMediaDriver with an injected fake player', () => {
  function createDriver(extra: MediaClockStateCallbacks = {}) {
    let nowMs = 1000;
    const { player, factory, mountCount } = createFakePlayer();
    const playStates: boolean[] = [];
    const durations: number[] = [];
    let ended = 0;
    const callbacks: MediaClockStateCallbacks = {
      onPlayStateChange: (playing) => playStates.push(playing),
      onDurationChange: (duration) => durations.push(duration),
      onEnded: () => {
        ended += 1;
      },
      ...extra,
    };
    const driver = new YouTubeMediaDriver(
      {} as unknown as HTMLElement,
      '9yeuOPMfxPY',
      FILM_DURATION_SEC,
      callbacks,
      { createPlayer: factory, now: () => nowMs },
    );
    return {
      driver,
      player,
      playStates,
      durations,
      endedRef: () => ended,
      mountCount,
      advance: (ms: number) => {
        nowMs += ms;
      },
    };
  }

  it('mounts the injected player without an iframe and reports readiness', () => {
    const { driver, mountCount, durations } = createDriver();
    expect(mountCount()).toBe(1);
    expect(driver.kind).toBe('youtube');
    expect(driver.isReady()).toBe(true);
    expect(driver.getDuration()).toBe(FILM_DURATION_SEC);
    expect(durations).toEqual([FILM_DURATION_SEC]);
  });

  it('returns the seek target on the same call stack as seek()', () => {
    const { driver, player } = createDriver();
    player.time = 3;

    driver.seek(10);

    expect(driver.getCurrentTime()).toBe(10);
    expect(player.seekTargets).toEqual([10]);
    // The stale pre-seek sample must not rubberband the clock back.
    expect(driver.getCurrentTime()).not.toBe(3);
  });

  it('clamps a seek at the end of the film timeline', () => {
    const { driver, player } = createDriver();
    driver.seek(200);
    expect(driver.getCurrentTime()).toBe(FILM_DURATION_SEC);
    expect(player.seekTargets).toEqual([FILM_DURATION_SEC]);
  });

  it('ignores stale pre-seek samples while the seek is in flight', () => {
    const { driver, player, advance } = createDriver();
    player.emitState(YT_PLAYER_STATE.PLAYING);
    player.time = 3;
    driver.seek(10);

    advance(400);
    expect(driver.getCurrentTime()).toBeCloseTo(10.4, 6);
    expect(driver.getCurrentTime()).not.toBeCloseTo(3, 3);
  });

  it('adopts the YouTube timestamp once the seek has caught up', () => {
    const { driver, player, advance } = createDriver();
    player.time = 3;
    driver.seek(10);
    player.time = 10.1;
    advance(200);

    expect(driver.getCurrentTime()).toBeCloseTo(10.1, 6);
  });

  it('emits play-state callbacks for PLAYING and PAUSED', () => {
    const { driver, player, playStates } = createDriver();

    player.emitState(YT_PLAYER_STATE.PLAYING);
    expect(driver.isPlaying()).toBe(true);
    expect(playStates).toEqual([true]);

    player.emitState(YT_PLAYER_STATE.PAUSED);
    expect(driver.isPlaying()).toBe(false);
    expect(playStates).toEqual([true, false]);
  });

  it('freezes the extrapolation while buffering without emitting a pause', () => {
    const { driver, player, playStates, advance } = createDriver();

    player.emitState(YT_PLAYER_STATE.PLAYING);
    advance(1000);
    player.time = 1;
    expect(driver.getCurrentTime()).toBeCloseTo(1, 6);

    player.emitState(YT_PLAYER_STATE.BUFFERING);
    advance(500);

    expect(driver.getCurrentTime()).toBeCloseTo(1, 6);
    expect(playStates).toEqual([true]);
    expect(playStates).not.toContain(false);
  });

  it('signals the end of the film', () => {
    const { driver, player, playStates, endedRef } = createDriver();
    player.emitState(YT_PLAYER_STATE.ENDED);
    expect(driver.isPlaying()).toBe(false);
    expect(playStates).toEqual([false]);
    expect(endedRef()).toBe(1);
  });

  it('forwards mute and playback rate to the player', () => {
    const { driver, player } = createDriver();

    driver.setMuted(true);
    expect(player.muted).toBe(true);
    expect(driver.isMuted()).toBe(true);
    driver.setMuted(false);
    expect(player.muted).toBe(false);

    driver.setPlaybackRate(1.5);
    expect(player.playbackRate).toBe(1.5);
    expect(driver.getPlaybackRate()).toBe(1.5);
    driver.setPlaybackRate(8);
    expect(driver.getPlaybackRate()).toBe(2);
  });

  it('surfaces a player error and stops claiming playback', () => {
    const errors: MediaPlayerError[] = [];
    const { driver, player, playStates } = createDriver({
      onError: (error) => errors.push(error),
    });

    player.emitState(YT_PLAYER_STATE.PLAYING);
    player.emitError(150);

    expect(errors).toEqual([
      { code: 150, message: 'The owner does not allow this video to be embedded.' },
    ]);
    expect(driver.isPlaying()).toBe(false);
    expect(playStates).toEqual([true, false]);
  });

  it('keeps unknown error codes readable', () => {
    const errors: MediaPlayerError[] = [];
    const { driver, player } = createDriver({ onError: (error) => errors.push(error) });

    player.emitError(999);

    expect(errors).toHaveLength(1);
    expect(errors[0]?.code).toBe(999);
    expect(errors[0]?.message).toContain('unknown');
    expect(driver.isPlaying()).toBe(false);
  });
});

describe('describeYouTubeError', () => {
  it('explains the codes the HUD can meet', () => {
    expect(describeYouTubeError(2)).toContain('video ID');
    expect(describeYouTubeError(100)).toContain('not found');
    expect(describeYouTubeError(101)).toContain('embedded');
    expect(describeYouTubeError(153)).toContain('referrer');
    expect(describeYouTubeError(42)).toBe('The player reported an unknown error.');
  });
});
