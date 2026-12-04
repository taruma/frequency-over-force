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
import type { CameraViewMode } from '../core/stage';
import { FOF_DATASET } from '../generated';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { useMediaClock } from '../hooks/useMediaClock';
import { describeYouTubeError } from '../media/youtubeMediaDriver';
import type { MediaPlayerError } from '../media/mediaTypes';
import { useStageFrameLoop } from '../hooks/useStageFrameLoop';
import { DioramaCanvas } from '../stage/DioramaCanvas';
import {
  FIGURE_LOOK_LABELS,
  STAGE_LOOK_LABELS,
  toggleFigureLook,
  toggleStageLook,
  type FigureLook,
  type StageLook,
} from '../stage/textured/stageLook';
import { ActiveCueInspector } from '../ui/ActiveCueInspector';
import { CueTimeline } from '../ui/CueTimeline';
import { FilmPanel } from '../ui/FilmPanel';
import { HudVisibilityMenu } from '../ui/HudVisibilityMenu';
import { HudPanel } from '../ui/HudPanel';
import {
  PANEL_MIN,
  TIMELINE_PANEL_H,
  clearHudLayout,
  clearHudOpacity,
  clearHudVisibility,
  clampLayout,
  createDefaultLayout,
  createDefaultOpacity,
  createDefaultVisibility,
  loadHudLayout,
  loadHudOpacity,
  loadHudVisibility,
  saveHudLayout,
  saveHudOpacity,
  saveHudVisibility,
  scriptExpandedRect,
  type HudBounds,
  type HudLayout,
  type HudPanelId,
  type HudRect,
  type HudVisibility,
} from '../ui/hudLayout';
import { CameraIcon, EyeIcon, EyeOffIcon, FilmIcon, OrbitIcon, RouteIcon } from '../ui/icons';
import { ScriptNowPanel } from '../ui/ScriptNowPanel';
import { ScriptReader } from '../ui/ScriptReader';
import {
  loadFigureLook,
  loadStageLook,
  saveFigureLook,
  saveStageLook,
} from '../ui/stageLookStorage';
import { UI_TOKENS } from '../ui/tokens';
import { TransportBar } from '../ui/TransportBar';
import { useHudAutoHide } from '../ui/useHudAutoHide';

const CAMERA_MODES: ReadonlyArray<{
  mode: CameraViewMode;
  label: string;
  shortcut: string;
  Icon: typeof RouteIcon;
}> = [
  { mode: 'scripted', label: 'Scripted', shortcut: '1', Icon: RouteIcon },
  { mode: 'free', label: 'Free Orbit', shortcut: '2', Icon: OrbitIcon },
  { mode: 'stage-pov', label: 'Stage POV', shortcut: '3', Icon: CameraIcon },
];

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
  const [scriptExpanded, setScriptExpanded] = useState(false);

  // 3D stage look: blueprint diorama (default) or the procedurally textured set.
  const [stageLook, setStageLook] = useState<StageLook>(() => loadStageLook());
  const toggleLook = useCallback(() => {
    setStageLook((prev) => {
      const next = toggleStageLook(prev);
      saveStageLook(next);
      return next;
    });
  }, []);
  // Characters: blueprint mannequins (default) or the procedurally textured figures.
  const [figureLook, setFigureLook] = useState<FigureLook>(() => loadFigureLook());
  const toggleFigures = useCallback(() => {
    setFigureLook((prev) => {
      const next = toggleFigureLook(prev);
      saveFigureLook(next);
      return next;
    });
  }, []);
  const { hudAwake } = useHudAutoHide(clock.isPlaying);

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

  const setOpacityLevel = useCallback((value: number) => {
    saveHudOpacity(value);
    setHudOpacity(value);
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

  const commitPanel = useCallback((id: HudPanelId, next: HudRect) => {
    setLayout((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, [id]: next };
      saveHudLayout(updated);
      return updated;
    });
  }, []);

  const commitScript = useCallback(
    (next: HudRect) => {
      setLayout((prev) => {
        if (!prev) return prev;
        // While expanded the panel borrows its size from the expanded rect; only
        // the position the user dragged to is persisted.
        const updated = {
          ...prev,
          script: scriptExpanded ? { ...prev.script, x: next.x, y: next.y } : next,
        };
        saveHudLayout(updated);
        return updated;
      });
    },
    [scriptExpanded],
  );

  const handleResetLayout = useCallback(() => {
    clearHudLayout();
    clearHudVisibility();
    clearHudOpacity();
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
    onToggleFilm: () => togglePanel('film'),
    onToggleHud: () => setHudEnabled((enabled) => !enabled),
  });

  const handleSelectSubState = (subStateId: string) => {
    const cue = dataset.cues.find((candidate) => candidate.subStateIds.includes(subStateId));
    if (cue) clock.seek(cue.startTime);
  };

  const activeShot = snapshot.frame.activeShot;
  const clockState = clock.isReady ? (clock.isPlaying ? 'playing' : 'paused') : 'loading player';
  const hudHidden = !hudEnabled || !hudAwake;
  const scriptRect =
    layout && bounds
      ? scriptExpanded
        ? scriptExpandedRect(layout.script, bounds)
        : layout.script
      : null;

  return (
    <div className="flex h-dvh min-h-0 flex-col overflow-hidden bg-app text-text-main">
      <header className={UI_TOKENS.layout.appHeader}>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-xl border border-border-main bg-surface-subtle font-mono text-[11px] font-bold tracking-tight text-text-main shadow-2xs"
          >
            FoF
          </span>
          <div className="flex min-w-0 flex-col leading-tight">
            <span className="truncate font-serif text-sm font-bold tracking-tight text-text-main">
              Frequency Over Force
            </span>
            <span className="truncate text-[9.5px] font-semibold uppercase tracking-[0.18em] text-text-faint">
              Playback Observatory
            </span>
          </div>

          <span aria-hidden="true" className="mx-1 h-3.5 w-px shrink-0 bg-border-main" />

          <span className={UI_TOKENS.chip.monoStrong}>{activeShot?.id ?? 'no shot'}</span>
          <span className="hidden min-w-0 truncate text-xs text-text-muted xl:inline">
            {activeShot?.label ?? 'no active shot'}
          </span>
          <span className={UI_TOKENS.chip.mono + ' hidden lg:inline-flex'}>
            {clock.sourceKind} · {clockState}
          </span>
          {hudPlayerError && (
            <span
              className={
                UI_TOKENS.chip.mono +
                ' hidden lg:inline-flex border-danger-border bg-danger-bg text-danger'
              }
            >
              player error {hudPlayerError.code}
            </span>
          )}
          <span className={UI_TOKENS.chip.mono + ' hidden 2xl:inline-flex'}>
            {activeCueIds.size} cues · {activeSubStateIds.size} sub-states
          </span>
        </div>

        <div role="tablist" aria-label="Camera mode" className={UI_TOKENS.button.segmentedGroup}>
          {CAMERA_MODES.map(({ mode, label, shortcut, Icon }) => (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={loop.cameraMode === mode}
              title={label + ' (' + shortcut + ')'}
              onClick={() => loop.setCameraMode(mode)}
              className={
                loop.cameraMode === mode
                  ? UI_TOKENS.button.segmentedItemActive
                  : UI_TOKENS.button.segmentedItem
              }
            >
              <Icon className="h-3.5 w-3.5 shrink-0 text-text-faint" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="flex shrink-0 items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={toggleLook}
            aria-pressed={stageLook === 'textured'}
            title="Switch the 3D stage between the blueprint diorama and the textured lecture hall"
            className={UI_TOKENS.button.miniPill + ' hidden md:inline-flex'}
          >
            Stage: {STAGE_LOOK_LABELS[stageLook]}
          </button>

          <button
            type="button"
            onClick={toggleFigures}
            aria-pressed={figureLook === 'textured'}
            title="Switch the characters between the blueprint mannequins and the textured figures"
            className={UI_TOKENS.button.miniPill + ' hidden md:inline-flex'}
          >
            Figures: {FIGURE_LOOK_LABELS[figureLook]}
          </button>

          <button
            type="button"
            onClick={handleResetLayout}
            title="Reset HUD panel positions and visibility"
            className={UI_TOKENS.button.miniPill + ' hidden md:inline-flex'}
          >
            Reset HUD
          </button>

          <HudVisibilityMenu
            visibility={visibility}
            onTogglePanel={togglePanel}
            onShowAll={showAllPanels}
            opacity={hudOpacity}
            onSetOpacity={setOpacityLevel}
          />

          <button
            type="button"
            onClick={() => togglePanel('film')}
            aria-pressed={visibility.film}
            title="Toggle the reference film (V)"
            aria-label="Toggle the reference film"
            className={visibility.film ? UI_TOKENS.button.iconPillActive : UI_TOKENS.button.iconPill}
          >
            <FilmIcon className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setHudEnabled((enabled) => !enabled)}
            aria-pressed={hudEnabled}
            title="Toggle the HUD (H)"
            aria-label="Toggle the HUD"
            className={hudEnabled ? UI_TOKENS.button.iconPillActive : UI_TOKENS.button.iconPill}
          >
            {hudEnabled ? <EyeIcon className="h-3.5 w-3.5" /> : <EyeOffIcon className="h-3.5 w-3.5" />}
          </button>
        </div>
      </header>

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
            onSelectStageCamera={() => loop.setCameraMode('stage-pov')}
            selectedEntityId={selectedEntityId}
            focusRequest={focusRequest}
            look={stageLook}
            figureLook={figureLook}
          />
        </div>

        {layout && bounds && scriptRect && (
          <div
            className="pointer-events-none absolute inset-0 transition-opacity duration-200"
            style={{ opacity: hudOpacity }}
          >
            <HudPanel
              panelId="script"
              rect={scriptRect}
              bounds={bounds}
              minWidth={PANEL_MIN.script.w}
              minHeight={PANEL_MIN.script.h}
              hidden={hudHidden || !visibility.script}
              resizable={!scriptExpanded}
              onCommit={commitScript}
              title={<span className={UI_TOKENS.layout.sectionTitleMini}>Auteur Script</span>}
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
              {scriptExpanded ? (
                <ScriptReader
                  dataset={dataset}
                  activeCueIds={activeCueIds}
                  activeSubStateIds={activeSubStateIds}
                  highlightSubStateIds={highlightSubStateIds}
                  onSelectSubState={handleSelectSubState}
                  showHeader={false}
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
            </HudPanel>

            <HudPanel
              panelId="inspector"
              rect={layout.inspector}
              bounds={bounds}
              minWidth={PANEL_MIN.inspector.w}
              minHeight={PANEL_MIN.inspector.h}
              hidden={hudHidden || !visibility.inspector}
              resizable
              onCommit={(next) => commitPanel('inspector', next)}
              title={<span className={UI_TOKENS.layout.sectionTitleMini}>Inspector</span>}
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
              hidden={hudHidden || !visibility.timeline}
              onCommit={(next) => commitPanel('timeline', next)}
              title={<span className={UI_TOKENS.layout.sectionTitleMini}>Timeline</span>}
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
              rect={layout.film}
              bounds={bounds}
              hidden={!hudEnabled || !visibility.film}
              onCommit={(next) => commitPanel('film', next)}
              isStagePov={loop.cameraMode === 'stage-pov'}
              onCompare={() =>
                loop.setCameraMode(loop.cameraMode === 'stage-pov' ? 'scripted' : 'stage-pov')
              }
              onReplay={() => {
                clock.seek(0);
                if (!clock.isPlaying) clock.togglePlay();
              }}
              onHide={() => togglePanel('film')}
            />
          </div>
        )}
      </div>
    </div>
  );
}
