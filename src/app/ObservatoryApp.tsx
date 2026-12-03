import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { findActiveCues, findActiveSubStateIds } from '../core/cues';
import {
  buildEntityTelemetry,
  cueLoopWindow,
  findActiveCuesForEntity,
  findActiveSubStatesForEntity,
  findCueById,
  findCuesForEntity,
  findSubStatesForEntity,
} from '../core/crosslink';
import type { BoundCue } from '../core/dataset';
import type { CameraViewMode } from '../core/stage';
import { FOF_DATASET } from '../generated';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { useMediaClock } from '../hooks/useMediaClock';
import { useStageFrameLoop } from '../hooks/useStageFrameLoop';
import { DioramaCanvas } from '../stage/DioramaCanvas';
import { ActiveCueInspector } from '../ui/ActiveCueInspector';
import { CueTimeline } from '../ui/CueTimeline';
import { formatTimecode } from '../ui/format';
import { ScriptReader } from '../ui/ScriptReader';
import { YouTubeViewport, type YouTubeViewportVariant } from '../ui/YouTubeViewport';

const CAMERA_MODES: ReadonlyArray<{ mode: CameraViewMode; label: string }> = [
  { mode: 'scripted', label: 'Scripted' },
  { mode: 'free', label: 'Free Orbit' },
  { mode: 'stage-pov', label: 'Stage POV' },
];

const PLAYBACK_RATES: readonly number[] = [0.5, 1, 1.5];

const VIDEO_VARIANTS: ReadonlyArray<{ variant: YouTubeViewportVariant; label: string }> = [
  { variant: 'docked', label: 'Dock' },
  { variant: 'floating', label: 'Float' },
  { variant: 'hidden', label: 'Hide' },
];

export function ObservatoryApp() {
  const dataset = FOF_DATASET;
  const score = dataset.score;

  const forceProcedural = useMemo(
    () => new URLSearchParams(window.location.search).get('clock') === 'procedural',
    [],
  );

  // The loop is created after the clock, so time jumps route through a ref.
  const loopRef = useRef<{ syncNow: () => void } | null>(null);
  const handleTimeJump = useCallback(() => {
    loopRef.current?.syncNow();
  }, []);

  const clock = useMediaClock({
    youtubeId: dataset.film.youtubeId,
    durationSec: dataset.film.durationSec,
    forceProcedural,
    onTimeJump: handleTimeJump,
  });

  const [videoVariant, setVideoVariant] = useState<YouTubeViewportVariant>('docked');
  const [hudVisible, setHudVisible] = useState(true);
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
  const [loopCueId, setLoopCueId] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ entityId: string; seq: number } | null>(null);
  const focusSeqRef = useRef(0);

  const loopWindow = useMemo(() => {
    if (!loopCueId) return null;
    const cue = findCueById(dataset, loopCueId);
    return cue ? cueLoopWindow(cue) : null;
  }, [dataset, loopCueId]);

  const loop = useStageFrameLoop(
    score,
    clock.driverRef,
    clock.isPlaying,
    clock.lastManualSeekIdRef,
    loopWindow,
    dataset.film.durationSec,
  );

  useEffect(() => {
    loopRef.current = loop;
  }, [loop]);

  const snapshot = loop.uiSnapshot;

  // Tier 2: cue and script state resolve from the ~10Hz snapshot, never from a second clock.
  const activeCues = useMemo(
    () => findActiveCues(dataset.cues, snapshot.timestampSec),
    [dataset.cues, snapshot.timestampSec],
  );
  const activeCueIds = useMemo(() => new Set(activeCues.map((cue) => cue.id)), [activeCues]);
  const activeSubStateIds = useMemo(
    () => new Set(findActiveSubStateIds(dataset.cues, snapshot.timestampSec)),
    [dataset.cues, snapshot.timestampSec],
  );

  // Selection cross-links (3D entity -> cues, Sub-States, telemetry).
  const selectedEntityCues = useMemo(
    () =>
      selectedEntityId
        ? findActiveCuesForEntity(dataset, selectedEntityId, snapshot.timestampSec)
        : [],
    [dataset, selectedEntityId, snapshot.timestampSec],
  );
  const selectedEntitySubStates = useMemo(
    () =>
      selectedEntityId
        ? findActiveSubStatesForEntity(dataset, selectedEntityId, snapshot.timestampSec)
        : [],
    [dataset, selectedEntityId, snapshot.timestampSec],
  );
  const highlightCueIds = useMemo(
    () =>
      selectedEntityId
        ? new Set(findCuesForEntity(dataset, selectedEntityId).map((cue) => cue.id))
        : undefined,
    [dataset, selectedEntityId],
  );
  const highlightSubStateIds = useMemo(
    () =>
      selectedEntityId
        ? new Set(findSubStatesForEntity(dataset, selectedEntityId).map((subState) => subState.id))
        : undefined,
    [dataset, selectedEntityId],
  );
  const telemetry = useMemo(
    () =>
      selectedEntityId ? buildEntityTelemetry(dataset, snapshot.frame, selectedEntityId) : null,
    [dataset, selectedEntityId, snapshot.frame],
  );

  const handlePlayCue = (cue: BoundCue) => {
    setLoopCueId(null);
    clock.seek(cue.startTime);
    if (!clock.isPlaying) clock.togglePlay();
  };

  const handleLoopCue = (cue: BoundCue) => {
    setLoopCueId(cue.id);
    clock.seek(cue.startTime);
    if (!clock.isPlaying) clock.togglePlay();
  };

  const handleFocusEntity = (entityId: string) => {
    focusSeqRef.current += 1;
    setFocusRequest({ entityId, seq: focusSeqRef.current });
    loop.setCameraMode('free');
  };

  useKeyboardShortcuts({
    onTogglePlay: clock.togglePlay,
    onStepFrames: clock.stepFrames,
    onSeekRelative: (deltaSec) => {
      const driver = clock.driverRef.current;
      if (driver) clock.seek(driver.getCurrentTime() + deltaSec);
    },
    onSetCameraMode: loop.setCameraMode,
    onCycleVideoVariant: () => {
      setVideoVariant((current) =>
        current === 'docked' ? 'floating' : current === 'floating' ? 'hidden' : 'docked',
      );
    },
    onToggleHud: () => setHudVisible((visible) => !visible),
  });

  const handleSelectSubState = (subStateId: string) => {
    const cue = dataset.cues.find((candidate) => candidate.subStateIds.includes(subStateId));
    if (cue) clock.seek(cue.startTime);
  };

  return (
    <div className="grid h-screen grid-rows-[minmax(0,1fr)_13rem] overflow-hidden bg-slate-950 text-slate-100">
      <div className="grid min-h-0 grid-cols-[minmax(0,1fr)_24rem_22rem]">
        <section className="relative min-h-0 min-w-0">
          <DioramaCanvas
            score={score}
            cameraMode={loop.cameraMode}
            isPlaying={clock.isPlaying}
            frameRef={loop.frameRef}
            uiFrame={snapshot.frame}
            lastManualSeekIdRef={clock.lastManualSeekIdRef}
            evaluateTick60fps={loop.evaluateTick60fps}
            onFreeOrbitPoseChange={loop.notifyFreeOrbitChange}
            onSelectEntity={setSelectedEntityId}
            onSelectStageCamera={() => loop.setCameraMode('stage-pov')}
            selectedEntityId={selectedEntityId}
            focusRequest={focusRequest}
          />

          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-2 p-3">
            <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-lg bg-slate-900/85 px-2.5 py-1.5 ring-1 ring-slate-700/70">
              <button
                type="button"
                onClick={clock.togglePlay}
                className="rounded bg-amber-500 px-3 py-1 text-sm font-semibold text-slate-950 hover:bg-amber-400"
              >
                {clock.isPlaying ? 'Pause' : 'Play'}
              </button>
              <button
                type="button"
                onClick={() => clock.stepFrames(-1)}
                className="rounded bg-slate-800 px-2 py-1 text-sm hover:bg-slate-700"
                aria-label="Step back one frame"
              >
                &#91;
              </button>
              <button
                type="button"
                onClick={() => clock.stepFrames(1)}
                className="rounded bg-slate-800 px-2 py-1 text-sm hover:bg-slate-700"
                aria-label="Step forward one frame"
              >
                &#93;
              </button>
              <div className="ml-2 flex items-center gap-1">
                {PLAYBACK_RATES.map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => clock.setPlaybackRate(rate)}
                    className={`rounded px-1.5 py-0.5 text-[11px] ${
                      clock.playbackRate === rate
                        ? 'bg-slate-700 font-semibold text-slate-100'
                        : 'text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    {rate}×
                  </button>
                ))}
              </div>
              <span className="ml-2 font-mono text-sm tabular-nums">
                {formatTimecode(snapshot.timestampSec)} / {formatTimecode(dataset.film.durationSec)}
              </span>
            </div>

            <div className="pointer-events-auto flex items-center gap-1 rounded-lg bg-slate-900/85 p-1 ring-1 ring-slate-700/70">
              {CAMERA_MODES.map(({ mode, label }) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => loop.setCameraMode(mode)}
                  className={`rounded px-2 py-1 text-xs ${
                    loop.cameraMode === mode
                      ? 'bg-sky-500 font-semibold text-slate-950'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {hudVisible && (
          <div className="pointer-events-none absolute left-4 top-4 rounded-lg bg-slate-900/85 px-3 py-2 text-xs ring-1 ring-slate-700/70">
            <div className="font-semibold text-slate-200">
              shot {snapshot.frame.activeShot?.id ?? '—'} ·{' '}
              {snapshot.frame.activeShot?.label ?? 'no active shot'}
            </div>
            <div className="text-slate-400">
              clock: {clock.sourceKind} ·{' '}
              {clock.isReady ? (clock.isPlaying ? 'playing' : 'paused') : 'loading player'}
            </div>
            <div className="text-slate-400">
              active cues: {activeCueIds.size} · sub-states: {activeSubStateIds.size}
            </div>
            {activeCueIds.size === 0 && (
              <div className="text-slate-500">
                no active cues — fade &amp; title card (SPEC.md §5.2)
              </div>
            )}
          </div>
          )}
        </section>

        <aside className="flex min-h-0 min-w-0 flex-col border-l border-slate-800">
          <header className="flex items-center justify-between gap-2 border-b border-slate-800 px-3 py-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Reference film
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  loop.setCameraMode('stage-pov');
                  setVideoVariant('docked');
                }}
                className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[11px] text-sky-300 hover:bg-sky-500/30"
              >
                Compare
              </button>
              {VIDEO_VARIANTS.map(({ variant, label }) => (
                <button
                  key={variant}
                  type="button"
                  onClick={() => setVideoVariant(variant)}
                  className={`rounded px-1.5 py-0.5 text-[11px] ${
                    videoVariant === variant
                      ? 'bg-slate-700 font-semibold text-slate-100'
                      : 'text-slate-400 hover:bg-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </header>

          <div className="h-48 shrink-0 border-b border-slate-800">
            <YouTubeViewport containerRef={clock.youtubeContainerRef} variant={videoVariant} />
          </div>

          <div className="min-h-0 flex-1">
            <ActiveCueInspector
              dataset={dataset}
              timestampSec={snapshot.timestampSec}
              activeCues={activeCues}
              selectedEntityId={selectedEntityId}
              selectedEntityCues={selectedEntityCues}
              selectedEntitySubStates={selectedEntitySubStates}
              telemetry={telemetry}
              loopCueId={loopCueId}
              onPlayCue={handlePlayCue}
              onLoopCue={handleLoopCue}
              onClearLoop={() => setLoopCueId(null)}
              onFocusEntity={handleFocusEntity}
              onClearEntity={() => setSelectedEntityId(null)}
            />
          </div>
        </aside>

        <aside className="flex min-h-0 min-w-0 flex-col border-l border-slate-800">
          <ScriptReader
            dataset={dataset}
            activeCueIds={activeCueIds}
            activeSubStateIds={activeSubStateIds}
            highlightSubStateIds={highlightSubStateIds}
            onSelectSubState={handleSelectSubState}
          />
        </aside>
      </div>

      <footer className="min-h-0 border-t border-slate-800">
        <CueTimeline
          dataset={dataset}
          driverRef={clock.driverRef}
          isPlaying={clock.isPlaying}
          timestampSec={snapshot.timestampSec}
          activeCueIds={activeCueIds}
          highlightCueIds={highlightCueIds}
          onSeek={clock.seek}
        />
      </footer>
    </div>
  );
}
