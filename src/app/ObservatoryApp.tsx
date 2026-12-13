import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
import { FOF_DATASET } from '../generated';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { useMediaClock } from '../hooks/useMediaClock';
import { describeYouTubeError } from '../media/youtubeMediaDriver';
import type { MediaPlayerError } from '../media/mediaTypes';
import { useStageFrameLoop } from '../hooks/useStageFrameLoop';
import { DioramaCanvas } from '../stage/DioramaCanvas';
import type { FigureLook, StageLook } from '../stage/textured/stageLook';
import { ActiveCueInspector } from '../ui/ActiveCueInspector';
import { AppHeader } from '../ui/AppHeader';
import { CueTimeline } from '../ui/CueTimeline';
import { DioramaViewControls } from '../ui/DioramaViewControls';
import { FilmPanel } from '../ui/FilmPanel';
import { StageCamPanel } from '../ui/StageCamPanel';
import { HudPanel } from '../ui/HudPanel';
import {
  PANEL_MIN,
  TIMELINE_PANEL_H,
  clearFilmDioramaRect,
  clearHudLayout,
  clearHudOpacity,
  clearHudVisibility,
  clearStageCamRect,
  clampLayout,
  clampRect,
  createDefaultFilmDioramaRect,
  createDefaultLayout,
  createDefaultOpacity,
  createDefaultStageCamRect,
  createDefaultVisibility,
  loadFilmDioramaRect,
  loadHudLayout,
  loadHudOpacity,
  loadHudVisibility,
  loadStageCamRect,
  saveFilmDioramaRect,
  saveHudLayout,
  saveHudOpacity,
  saveHudVisibility,
  saveStageCamRect,
  scriptExpandedRect,
  type HudBounds,
  type HudLayout,
  type HudPanelId,
  type HudRect,
  type HudVisibility,
} from '../ui/hudLayout';
import { InspectorIcon, ScriptIcon, TimelineIcon } from '../ui/icons';
import { motionDataAttribute, useMotionPreference } from '../ui/motionPreference';
import { ScriptNowPanel } from '../ui/ScriptNowPanel';
import { ScriptReader } from '../ui/ScriptReader';
import { ShotBreakdownPill } from '../ui/ShotBreakdownPill';
import {
  loadFigureLook,
  loadStageLook,
  saveFigureLook,
  saveStageLook,
} from '../ui/stageLookStorage';
import { UI_TOKENS } from '../ui/tokens';
import { TransportBar } from '../ui/TransportBar';
import { TransportStrip } from '../ui/TransportStrip';
import { useHudAutoHide } from '../ui/useHudAutoHide';
import {
  loadObservatoryView,
  saveObservatoryView,
  type ObservatoryView,
} from '../ui/viewMode';

export function ObservatoryApp() {
  const dataset = FOF_DATASET;
  const score = dataset.score;

  const forceProcedural = useMemo(
    () => new URLSearchParams(window.location.search).get('clock') === 'procedural',
    [],
  );

  // Verification switch: ?playerError=<code> shows the HUD error state without a live failure.
  const debugPlayerError = useMemo<MediaPlayerError | null>(() => {
    const raw = new URLSearchParams(window.location.search).get('playerError');
    if (!raw) return null;
    const code = Number(raw);
    return Number.isFinite(code) ? { code, message: describeYouTubeError(code) } : null;
  }, []);

  // The loop is created after the clock, so time jumps route through a ref.
  const loopRef = useRef<{ syncNow: () => void } | null>(null);
  const handleTimeJump = useCallback(() => {
    loopRef.current?.syncNow();
  }, []);

  // The film host node is state, not a plain ref: the clock must know when the
  // HUD has actually mounted it before it chooses its driver.
  const [filmHost, setFilmHost] = useState<HTMLDivElement | null>(null);
  const handleFilmHost = useCallback((el: HTMLDivElement | null) => setFilmHost(el), []);

  const clock = useMediaClock({
    youtubeId: dataset.film.youtubeId,
    durationSec: dataset.film.durationSec,
    container: filmHost,
    forceProcedural,
    onTimeJump: handleTimeJump,
  });

  // A new player error always reappears; only the exact one the user dismissed stays hidden.
  const [dismissedError, setDismissedError] = useState<MediaPlayerError | null>(null);
  const activePlayerError = debugPlayerError ?? clock.playerError;
  const hudPlayerError =
    activePlayerError && dismissedError !== activePlayerError ? activePlayerError : null;

  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
  const [loopCueId, setLoopCueId] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ entityId: string; seq: number } | null>(null);
  const focusSeqRef = useRef(0);

  // HUD state: layout rectangles, visibility and the script reader's size.
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [bounds, setBounds] = useState<HudBounds | null>(null);
  const [layout, setLayout] = useState<HudLayout | null>(() => loadHudLayout());
  const [hudEnabled, setHudEnabled] = useState(true);
  const [visibility, setVisibility] = useState<HudVisibility>(() => loadHudVisibility());
  const [hudOpacity, setHudOpacity] = useState<number>(() => loadHudOpacity());
  /** The film window's rectangle in the Film & Diorama view; null keeps its default. */
  const [filmDioramaRect, setFilmDioramaRect] = useState<HudRect | null>(() =>
    loadFilmDioramaRect(),
  );
  /** The stage camera window's own rectangle; null keeps its default. */
  const [stageCamRect, setStageCamRect] = useState<HudRect | null>(() => loadStageCamRect());
  const [scriptExpanded, setScriptExpanded] = useState(false);
  /** Size the expanded reader was resized to; null keeps the default expanded size. */
  const [scriptExpandedSize, setScriptExpandedSize] = useState<{ w: number; h: number } | null>(
    null,
  );

  // Top-level view: which windows sit over the diorama. Switching only changes
  // visibility; the film host and the master clock are never touched.
  const [view, setView] = useState<ObservatoryView>(() => loadObservatoryView());
  const selectView = useCallback((next: ObservatoryView) => {
    setView(next);
    saveObservatoryView(next);
  }, []);

  // 3D stage look: the procedurally textured set (default) or the blueprint diorama.
  const [stageLook, setStageLook] = useState<StageLook>(() => loadStageLook());
  const chooseStageLook = useCallback((look: StageLook) => {
    setStageLook(look);
    saveStageLook(look);
  }, []);
  // Characters: blueprint mannequins (default) or the procedurally textured figures.
  const [figureLook, setFigureLook] = useState<FigureLook>(() => loadFigureLook());
  const chooseFigureLook = useCallback((look: FigureLook) => {
    setFigureLook(look);
    saveFigureLook(look);
  }, []);
  const { hudAwake } = useHudAutoHide(clock.isPlaying);
  // Motion: the OS setting unless the user pinned a choice in Settings.
  const motion = useMotionPreference();

  const togglePanel = useCallback((id: HudPanelId) => {
    setVisibility((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      saveHudVisibility(next);
      return next;
    });
  }, []);

  const showAllPanels = useCallback(() => {
    const next = createDefaultVisibility();
    saveHudVisibility(next);
    setVisibility(next);
  }, []);

  /** One opacity for every window: moving any header's slider moves them all. */
  const setOpacityLevel = useCallback((percent: number) => {
    saveHudOpacity(percent);
    setHudOpacity(percent);
  }, []);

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
    // The observatory opens on the reset view: Free Orbit at the fixed front view.
    { initialCameraMode: 'free' },
  );

  useEffect(() => {
    loopRef.current = loop;
  }, [loop]);

  const snapshot = loop.uiSnapshot;
  const { setCameraMode } = loop;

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

  // Measure the stage region; panel rectangles are stored in its pixel space.
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      setBounds({ w: Math.round(rect.width), h: Math.round(rect.height) });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Keep every panel inside the stage after a window resize.
  useLayoutEffect(() => {
    if (!bounds) return;
    setLayout((prev) => clampLayout(prev ?? createDefaultLayout(bounds), bounds));
  }, [bounds]);

  useLayoutEffect(() => {
    if (!bounds) return;
    setFilmDioramaRect((prev) => (prev ? clampRect(prev, bounds, PANEL_MIN.film) : null));
  }, [bounds]);

  useLayoutEffect(() => {
    if (!bounds) return;
    setStageCamRect((prev) => (prev ? clampRect(prev, bounds, PANEL_MIN.stagecam) : null));
  }, [bounds]);

  const commitPanel = useCallback((id: HudPanelId, next: HudRect) => {
    setLayout((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, [id]: next };
      saveHudLayout(updated);
      return updated;
    });
  }, []);

  const commitScript = useCallback(
    (next: HudRect, rememberExpandedSize = true) => {
      setLayout((prev) => {
        if (!prev) return prev;
        // While expanded the window borrows its size from the expanded rect; only
        // the position the user dragged to is persisted.
        const updated = {
          ...prev,
          script: scriptExpanded ? { ...prev.script, x: next.x, y: next.y } : next,
        };
        saveHudLayout(updated);
        return updated;
      });
      // The size the user gave the expanded reader is kept for this session; the layout
      // store persists the compact rectangle only.
      if (scriptExpanded && rememberExpandedSize) {
        setScriptExpandedSize({ w: next.w, h: next.h });
      }
    },
    [scriptExpanded],
  );

  /** Puts one window back at its default position and size, leaving the others alone. */
  const resetPanel = useCallback(
    (id: HudPanelId) => {
      if (!bounds) return;
      // The film window has its own rectangle in the Film & Diorama view.
      if (id === 'film' && view === 'film-diorama') {
        clearFilmDioramaRect();
        setFilmDioramaRect(null);
        return;
      }
      // The stage camera window keeps a rectangle of its own in every view.
      if (id === 'stagecam') {
        clearStageCamRect();
        setStageCamRect(null);
        return;
      }
      const rect = createDefaultLayout(bounds)[id];
      if (id === 'script') {
        setScriptExpandedSize(null);
        commitScript(rect, false);
      } else {
        commitPanel(id, rect);
      }
    },
    [bounds, commitPanel, commitScript, view],
  );

  /** The chrome every window shares: the shared opacity slider, its own reset and hide. */
  const windowChrome = useCallback(
    (id: HudPanelId) => ({
      opacity: hudOpacity,
      onOpacityChange: setOpacityLevel,
      onReset: () => resetPanel(id),
      onClose: () => togglePanel(id),
    }),
    [hudOpacity, setOpacityLevel, resetPanel, togglePanel],
  );

  const handleResetLayout = useCallback(() => {
    clearHudLayout();
    clearHudVisibility();
    clearHudOpacity();
    clearFilmDioramaRect();
    setFilmDioramaRect(null);
    clearStageCamRect();
    setStageCamRect(null);
    setScriptExpandedSize(null);
    setVisibility(createDefaultVisibility());
    setHudOpacity(createDefaultOpacity());
    if (bounds) setLayout(createDefaultLayout(bounds));
  }, [bounds]);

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

  const handleFocusEntity = useCallback(
    (entityId: string) => {
      focusSeqRef.current += 1;
      setFocusRequest({ entityId, seq: focusSeqRef.current });
      setCameraMode('free');
    },
    [setCameraMode],
  );

  const handleSelectStageCamera = useCallback(() => {
    setCameraMode('stage-pov');
  }, [setCameraMode]);

  // Reset view, the diorama's own control: Free Orbit at the fixed front view, so the view
  // the user asked for survives playback and scrubbing. The app opens in exactly that state,
  // so a refresh and Reset view show the same thing: `seq: 1` is the first request and the
  // camera rig applies it before the first paint.
  const [viewResetRequest, setViewResetRequest] = useState<{ seq: number } | null>({ seq: 1 });
  const handleResetView = useCallback(() => {
    setCameraMode('free');
    setViewResetRequest((prev) => ({ seq: (prev?.seq ?? 0) + 1 }));
  }, [setCameraMode]);

  /** Replay: jump back to the start and play, from the film window or the transport. */
  const handleReplay = () => {
    clock.seek(0);
    if (!clock.isPlaying) clock.togglePlay();
  };

  const handleClearSelection = useCallback(() => {
    setSelectedEntityId(null);
  }, []);

  useKeyboardShortcuts({
    onTogglePlay: clock.togglePlay,
    onStepFrames: clock.stepFrames,
    onSeekRelative: (deltaSec) => {
      const driver = clock.driverRef.current;
      if (driver) clock.seek(driver.getCurrentTime() + deltaSec);
    },
    onResetView: handleResetView,
    onSetCameraMode: setCameraMode,
    onToggleFilm: () => togglePanel('film'),
    onToggleStageCam: () => togglePanel('stagecam'),
    onToggleHud: () => setHudEnabled((enabled) => !enabled),
    onClearSelection: handleClearSelection,
  });

  const handleSelectSubState = (subStateId: string) => {
    const cue = dataset.cues.find((candidate) => candidate.subStateIds.includes(subStateId));
    if (cue) clock.seek(cue.startTime);
  };

  const clockState = clock.isReady ? (clock.isPlaying ? 'playing' : 'paused') : 'loading player';
  // Clock telemetry moved out of the bar and into the settings popover, next to the controls it describes.
  const statusLine = {
    clock: clock.sourceKind + ' · ' + clockState,
    activity: activeCueIds.size + ' cues · ' + activeSubStateIds.size + ' sub-states',
  };
  const hudHidden = !hudEnabled || !hudAwake;
  // Film & Diorama shows the film window and the stage alone: the detail windows
  // stay mounted and only stop painting and taking input.
  const detailsHidden = view === 'film-diorama';
  const scriptRect =
    layout && bounds
      ? scriptExpanded
        ? clampRect(
            { ...scriptExpandedRect(layout.script, bounds), ...scriptExpandedSize },
            bounds,
            PANEL_MIN.script,
          )
        : layout.script
      : null;
  // The film window follows whichever view is on screen: each keeps its own rectangle.
  const filmRect =
    layout && bounds
      ? view === 'film-diorama'
        ? clampRect(
            filmDioramaRect ?? createDefaultFilmDioramaRect(bounds),
            bounds,
            PANEL_MIN.film,
          )
        : layout.film
      : null;

  return (
    <div
      data-motion={motionDataAttribute(motion.reduced)}
      className="flex h-dvh min-h-0 flex-col overflow-hidden bg-app text-text-main"
    >
      <AppHeader
        view={view}
        onSelectView={selectView}
        playerError={hudPlayerError}
        settings={{
          hudEnabled,
          onToggleHud: () => setHudEnabled((enabled) => !enabled),
          visibility,
          onTogglePanel: togglePanel,
          onShowAll: showAllPanels,
          stageLook,
          onSetStageLook: chooseStageLook,
          figureLook,
          onSetFigureLook: chooseFigureLook,
          onResetHud: handleResetLayout,
          motionPreference: motion.preference,
          onSetMotionPreference: motion.setPreference,
          status: statusLine,
        }}
      />

      <div ref={stageRef} className="relative min-h-0 flex-1 overflow-hidden bg-app">
        <div className="absolute inset-0">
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
            onFocusEntity={handleFocusEntity}
            onSelectStageCamera={handleSelectStageCamera}
            selectedEntityId={selectedEntityId}
            focusRequest={focusRequest}
            resetRequest={viewResetRequest}
            look={stageLook}
            figureLook={figureLook}
          />
        </div>

        <ShotBreakdownPill score={score} frame={snapshot.frame} />

        {view === 'film-diorama' && (
          <TransportStrip
            driverRef={clock.driverRef}
            isPlaying={clock.isPlaying}
            playbackRate={clock.playbackRate}
            isMuted={clock.isMuted}
            timestampSec={snapshot.timestampSec}
            durationSec={dataset.film.durationSec}
            onTogglePlay={clock.togglePlay}
            onReplay={handleReplay}
            onToggleMute={clock.toggleMute}
            onSetPlaybackRate={clock.setPlaybackRate}
            onSeek={clock.seek}
            viewSlot={
              <DioramaViewControls
                cameraMode={loop.cameraMode}
                onSetCameraMode={setCameraMode}
                onResetView={handleResetView}
              />
            }
          />
        )}

        {layout && bounds && scriptRect && (
          <div
            className={'pointer-events-none absolute inset-0 ' + UI_TOKENS.motion.fade}
            style={{ opacity: hudOpacity / 100 }}
          >
            <HudPanel
              panelId="script"
              rect={scriptRect}
              bounds={bounds}
              minWidth={PANEL_MIN.script.w}
              minHeight={PANEL_MIN.script.h}
              hidden={hudHidden || detailsHidden || !visibility.script}
              resizable
              onCommit={commitScript}
              icon={<ScriptIcon className="h-3.5 w-3.5" />}
              title="Auteur Script"
              {...windowChrome('script')}
              actions={
                <button
                  type="button"
                  onClick={() => setScriptExpanded((expanded) => !expanded)}
                  aria-pressed={scriptExpanded}
                  className={UI_TOKENS.button.headerAction}
                >
                  {scriptExpanded ? 'Compact' : 'Full script'}
                </button>
              }
            >
              {/* Full script and Compact cross-fade their body; the window rectangle stays instant. */}
              <div
                key={scriptExpanded ? 'full' : 'compact'}
                className={'h-full min-h-0 ' + UI_TOKENS.motion.enterFade}
              >
                {scriptExpanded ? (
                  <ScriptReader
                    dataset={dataset}
                    activeCueIds={activeCueIds}
                    activeSubStateIds={activeSubStateIds}
                    highlightSubStateIds={highlightSubStateIds}
                    onSelectSubState={handleSelectSubState}
                    showHeader={false}
                    reducedMotion={motion.reduced}
                  />
                ) : (
                  <ScriptNowPanel
                    dataset={dataset}
                    activeCueIds={activeCueIds}
                    activeSubStateIds={activeSubStateIds}
                    highlightSubStateIds={highlightSubStateIds}
                    onSelectSubState={handleSelectSubState}
                  />
                )}
              </div>
            </HudPanel>

            <HudPanel
              panelId="inspector"
              rect={layout.inspector}
              bounds={bounds}
              minWidth={PANEL_MIN.inspector.w}
              minHeight={PANEL_MIN.inspector.h}
              hidden={hudHidden || detailsHidden || !visibility.inspector}
              resizable
              onCommit={(next) => commitPanel('inspector', next)}
              icon={<InspectorIcon className="h-3.5 w-3.5" />}
              title="Inspector"
              {...windowChrome('inspector')}
            >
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
            </HudPanel>

            <HudPanel
              panelId="timeline"
              rect={layout.timeline}
              bounds={bounds}
              minWidth={PANEL_MIN.timeline.w}
              minHeight={TIMELINE_PANEL_H}
              hidden={hudHidden || detailsHidden || !visibility.timeline}
              resizable
              onCommit={(next) => commitPanel('timeline', next)}
              icon={<TimelineIcon className="h-3.5 w-3.5" />}
              title="Timeline"
              above={
                <DioramaViewControls
                  cameraMode={loop.cameraMode}
                  onSetCameraMode={setCameraMode}
                  onResetView={handleResetView}
                />
              }
              {...windowChrome('timeline')}
            >
              <CueTimeline
                dataset={dataset}
                driverRef={clock.driverRef}
                isPlaying={clock.isPlaying}
                timestampSec={snapshot.timestampSec}
                activeCueIds={activeCueIds}
                highlightCueIds={highlightCueIds}
                onSeek={clock.seek}
                headerSlot={
                  <TransportBar
                    isPlaying={clock.isPlaying}
                    playbackRate={clock.playbackRate}
                    timestampSec={snapshot.timestampSec}
                    durationSec={dataset.film.durationSec}
                    onTogglePlay={clock.togglePlay}
                    onStepFrames={clock.stepFrames}
                    onSetPlaybackRate={clock.setPlaybackRate}
                  />
                }
              />
            </HudPanel>

            <FilmPanel
              onContainer={handleFilmHost}
              error={hudPlayerError}
              onDismissError={
                activePlayerError ? () => setDismissedError(activePlayerError) : undefined
              }
              rect={filmRect ?? layout.film}
              bounds={bounds}
              hidden={!hudEnabled || !visibility.film}
              onCommit={(next) => {
                if (view === 'film-diorama') {
                  setFilmDioramaRect(next);
                  saveFilmDioramaRect(next);
                } else {
                  commitPanel('film', next);
                }
              }}
              {...windowChrome('film')}
            />

            {/* The Stage Cam monitor is a Film & Diorama window, and it is mounted only while
                it is shown: hiding it releases the whole second WebGL context. */}
            {view === 'film-diorama' && hudEnabled && visibility.stagecam && (
              <StageCamPanel
                rect={stageCamRect ?? createDefaultStageCamRect(bounds)}
                bounds={bounds}
                onCommit={(next) => {
                  setStageCamRect(next);
                  saveStageCamRect(next);
                }}
                {...windowChrome('stagecam')}
                score={score}
                frameRef={loop.frameRef}
                uiFrame={snapshot.frame}
                isPlaying={clock.isPlaying}
                look={stageLook}
                figureLook={figureLook}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
