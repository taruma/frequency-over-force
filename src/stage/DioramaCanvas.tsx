// Adapted from stageflow/stageplay src/stage/DioramaCanvas.tsx (read-only reference).
/**
 * Root React Three Fiber Canvas orchestrating the 60fps evaluation tick,
 * Blueprint Floor Grid, Observer Camera Rig, Illustrative Stage Camera Rig,
 * and Directional Mannequins.
 *
 * Trimmed from the StageFlow original:
 *   - `StageCamDofEffect` (single-pass bokeh post effect) removed.
 *   - `HeadlessAdvanceBridge` (headless export bridge) removed.
 *   - Camera presets, .glb skin props and theme switching removed.
 *
 * Performance Architecture:
 *   - `frameloop` is 'always' while playing and 'demand' while paused.
 *   - In demand mode frames are only requested on prop changes, resize and pointer
 *     or orbit interaction - never on a timer.
 */

import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import type {
  CameraViewMode,
  SphericalPose,
  StageFrame,
  StageScore,
} from '../core/stage/types';
import { FRONT_VIEW_POSE } from '../core/stage/constants';
import { sphericalToCartesian } from '../core/stage/sphericalMath';
import { SEMANTIC_COLORS } from '../design';
import { UI_TOKENS } from '../ui/tokens';
import { BlueprintStageScene } from './BlueprintStageScene';
import { ObserverCameraRig } from './ObserverCameraRig';
import { StageCameraRig } from './StageCameraRig';
import { HoverRing, SelectionRing } from './SelectionRing';
import { buildDioramaBackdropStyle } from './dioramaBackdrop';
import { getDioramaThemeColors } from './dioramaTheme';
import { getHoverTarget, setHoverTarget, subscribeHover } from './hoverChannel';
import { isObserverOrbitEnabled } from './observerOrbit';
import { CLICK_SLOP_PX } from './pointerInteractions';
import { STAGE_FRAME_PRIORITY } from './stageSyncGate';
import {
  TEXTURED_LOOK_FOG_FAR,
  TEXTURED_LOOK_FOG_NEAR,
  type FigureLook,
  type StageLook,
} from './textured/stageLook';

export interface DioramaCanvasProps {
  score: StageScore;
  cameraMode: CameraViewMode;
  isPlaying: boolean;
  frameRef: React.RefObject<StageFrame>;
  uiFrame: StageFrame;
  lastManualSeekIdRef: React.RefObject<number>;
  evaluateTick60fps: () => StageFrame;
  onFreeOrbitPoseChange: (pose: SphericalPose, immediate?: boolean) => void;
  /** Selects an entity; `null` clears the selection when the stage itself is clicked. */
  onSelectEntity?: (entityId: string | null) => void;
  /** Double-click: frame an entity in free orbit. */
  onFocusEntity?: (entityId: string) => void;
  onSelectStageCamera?: () => void;
  selectedEntityId?: string | null;
  focusRequest?: { entityId: string; seq: number } | null;
  /** Reset view: a new `seq` cuts the observer to the fixed front view. */
  resetRequest?: { seq: number } | null;
  /** The procedurally textured lecture hall (default) or the blueprint diorama. */
  look: StageLook;
  /** Blueprint mannequins (default) or the procedurally textured figures. */
  figureLook: FigureLook;
}

/**
 * Hover marker per look: a core stroke with a contrasting edge under it, so it reads on the
 * light blueprint floor and on the dark deck alike (and the reverse in the dim hall).
 */
const HOVER_RING_COLOR: Record<StageLook, { core: string; halo: string }> = {
  blueprint: { core: SEMANTIC_COLORS['--text-main'], halo: SEMANTIC_COLORS['--surface'] },
  textured: { core: SEMANTIC_COLORS['--surface'], halo: SEMANTIC_COLORS['--text-main'] },
};

/** Gap between the pointer and the hover tooltip, and the smallest gap to the stage edge. */
const TOOLTIP_OFFSET = { x: 14, y: 18, edge: 8 } as const;

/**
 * Runs the parent-owned stateless frame evaluator once per frame, before the
 * OrbitControls (-1) and rig transforms (-0.5) so `frameRef.current` is fresh.
 */
const FrameLoopTicker: React.FC<{ onTick: () => void }> = ({ onTick }) => {
  useFrame(() => {
    onTick();
  }, STAGE_FRAME_PRIORITY.EVALUATE_FRAME);
  return null;
};

/**
 * Demand-mode scheduler: re-evaluates and requests a frame whenever the React
 * snapshot, the score, the camera mode, the stage or figure look, the selection or the
 * canvas size changes while paused.
 */
const CanvasDemandInvalidator: React.FC<{
  score: StageScore;
  cameraMode: CameraViewMode;
  look: StageLook;
  figureLook: FigureLook;
  isPlaying: boolean;
  selectedEntityId: string | null;
  uiFrame: StageFrame;
  frameRef: React.RefObject<StageFrame>;
  evaluateTick60fps: () => StageFrame;
}> = ({
  score,
  cameraMode,
  look,
  figureLook,
  isPlaying,
  selectedEntityId,
  uiFrame,
  frameRef,
  evaluateTick60fps,
}) => {
  const invalidate = useThree((state) => state.invalidate);
  const size = useThree((state) => state.size);

  React.useLayoutEffect(() => {
    // While playing, the 60fps tick already evaluates every rendered frame.
    if (!isPlaying) {
      const frame = evaluateTick60fps();
      if (frame) frameRef.current = frame;
    }
    // R3F's setFrameloop neither restarts a stopped loop nor draws a frame, so both
    // transitions need an explicit wake: 'always' has to resume rendering, and 'demand'
    // has to paint the paused frame.
    invalidate();
  }, [
    score,
    cameraMode,
    look,
    figureLook,
    isPlaying,
    selectedEntityId,
    uiFrame,
    frameRef,
    size.width,
    size.height,
    evaluateTick60fps,
    invalidate,
  ]);

  return null;
};

export function resolveDioramaGlOptions(): {
  antialias: true;
  alpha: true;
  powerPreference: 'high-performance';
  preserveDrawingBuffer: boolean;
} {
  return {
    antialias: true,
    // The canvas must stay transparent: the diorama's dimmed dot-grid backdrop is the page
    // behind it, and the scene paints no background of its own.
    alpha: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  };
}

export const DioramaCanvas: React.FC<DioramaCanvasProps> = ({
  score,
  cameraMode,
  isPlaying,
  frameRef,
  uiFrame,
  lastManualSeekIdRef,
  evaluateTick60fps,
  onFreeOrbitPoseChange,
  onSelectEntity,
  onFocusEntity,
  onSelectStageCamera,
  selectedEntityId = null,
  focusRequest = null,
  resetRequest = null,
  look,
  figureLook,
}) => {
  const themeColors = useMemo(() => getDioramaThemeColors(), []);
  const backdropStyle = useMemo(() => buildDioramaBackdropStyle(themeColors), [themeColors]);
  const glConfig = useMemo(() => resolveDioramaGlOptions(), []);
  const dpr = useMemo<[number, number]>(() => [1, 1.5], []);
  const isTextured = look === 'textured';

  // The stage's front side, seen from the house: the one fixed view the reset control
  // returns to, whatever the playhead is doing.
  const resetTransform = useMemo(() => sphericalToCartesian(FRONT_VIEW_POSE), []);

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const tooltipLabelRef = useRef<HTMLSpanElement | null>(null);
  const tooltipHintRef = useRef<HTMLSpanElement | null>(null);
  const tooltipSizeRef = useRef({ width: 0, height: 0 });
  const pointerRef = useRef({ x: 0, y: 0, known: false });
  const pressRef = useRef({ active: false, x: 0, y: 0 });
  const isDraggingRef = useRef(false);
  const isOrbitEnabledRef = useRef(false);

  // The parent owns the clock; the canvas only asks for the evaluated frame.
  const handleEvaluateTick = useCallback(() => {
    const frame = evaluateTick60fps();
    if (frame) frameRef.current = frame;
  }, [evaluateTick60fps, frameRef]);

  /** A pickable object under the pointer, an orbitable stage, or neither. */
  const applyCursor = useCallback(() => {
    const el = wrapperRef.current;
    if (!el) return;
    if (getHoverTarget()) el.style.cursor = 'pointer';
    else if (isOrbitEnabledRef.current) el.style.cursor = isDraggingRef.current ? 'grabbing' : 'grab';
    else el.style.cursor = 'default';
  }, []);

  /** Keeps the hover tooltip beside the pointer and inside the stage. */
  const placeTooltip = useCallback(() => {
    const tip = tooltipRef.current;
    const wrapper = wrapperRef.current;
    const pointer = pointerRef.current;
    if (!tip || !wrapper || tip.hidden || !pointer.known) return;
    const bounds = wrapper.getBoundingClientRect();
    const { width, height } = tooltipSizeRef.current;
    const x = pointer.x - bounds.left + TOOLTIP_OFFSET.x;
    const y = pointer.y - bounds.top + TOOLTIP_OFFSET.y;
    const clampedX = Math.max(TOOLTIP_OFFSET.edge, Math.min(x, bounds.width - width - TOOLTIP_OFFSET.edge));
    const clampedY = Math.max(TOOLTIP_OFFSET.edge, Math.min(y, bounds.height - height - TOOLTIP_OFFSET.edge));
    tip.style.transform = `translate3d(${Math.round(clampedX)}px,${Math.round(clampedY)}px,0)`;
  }, []);

  const rememberPointer = useCallback((clientX: number, clientY: number) => {
    const pointer = pointerRef.current;
    pointer.x = clientX;
    pointer.y = clientY;
    pointer.known = true;
  }, []);

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const press = pressRef.current;
      press.active = event.button === 0;
      press.x = event.clientX;
      press.y = event.clientY;
      rememberPointer(event.clientX, event.clientY);
    },
    [rememberPointer],
  );

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      rememberPointer(event.clientX, event.clientY);
      const press = pressRef.current;
      const travelled = Math.hypot(event.clientX - press.x, event.clientY - press.y);
      if (press.active && !isDraggingRef.current && travelled > CLICK_SLOP_PX) {
        isDraggingRef.current = true;
        applyCursor();
      }
      placeTooltip();
    },
    [applyCursor, placeTooltip, rememberPointer],
  );

  const handlePointerRelease = useCallback(() => {
    pressRef.current.active = false;
    isDraggingRef.current = false;
    applyCursor();
  }, [applyCursor]);

  const handlePointerLeave = useCallback(() => {
    pressRef.current.active = false;
    isDraggingRef.current = false;
    setHoverTarget(null);
    applyCursor();
  }, [applyCursor]);

  const handlePointerMissed = useCallback(() => {
    onSelectEntity?.(null);
  }, [onSelectEntity]);

  useEffect(() => {
    isOrbitEnabledRef.current = isObserverOrbitEnabled(cameraMode, isPlaying);
    // A camera cut, or the stage moving under a still pointer during playback, can leave a
    // hover resolved against a view that no longer exists.
    setHoverTarget(null);
    applyCursor();
  }, [cameraMode, isPlaying, applyCursor]);

  useEffect(() => {
    return subscribeHover((target) => {
      const tip = tooltipRef.current;
      if (tip) {
        if (target) {
          if (tooltipLabelRef.current) tooltipLabelRef.current.textContent = target.label;
          if (tooltipHintRef.current) tooltipHintRef.current.textContent = target.hint;
          tip.hidden = false;
          tooltipSizeRef.current.width = tip.offsetWidth;
          tooltipSizeRef.current.height = tip.offsetHeight;
          placeTooltip();
        } else {
          tip.hidden = true;
        }
      }
      applyCursor();
    });
  }, [applyCursor, placeTooltip]);

  return (
    <div
      ref={wrapperRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerRelease}
      onPointerCancel={handlePointerRelease}
      onPointerLeave={handlePointerLeave}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        userSelect: 'none',
        // The diorama's backdrop: a dimmed tone with a dot grid, behind the transparent canvas.
        ...backdropStyle,
      }}
    >
      <Canvas
        frameloop={isPlaying ? 'always' : 'demand'}
        gl={glConfig}
        dpr={dpr}
        camera={{
          fov: 40,
          near: 0.1,
          far: 250,
          position: [4.5, 3.5, 6.0],
        }}
        onPointerMissed={handlePointerMissed}
      >
        {/* No scene background: the canvas stays transparent so the backdrop shows through.
            Geometry fades into the same tone through the fog; the looks only differ in fog depth. */}
        <fog
          attach="fog"
          args={[
            themeColors.fog,
            isTextured ? TEXTURED_LOOK_FOG_NEAR : 45,
            isTextured ? TEXTURED_LOOK_FOG_FAR : 160,
          ]}
        />

        {/* 60fps Stateless Frame Evaluator Tick */}
        <FrameLoopTicker onTick={handleEvaluateTick} />

        {/* Demand-mode wake on prop changes / resize */}
        <CanvasDemandInvalidator
          score={score}
          cameraMode={cameraMode}
          look={look}
          figureLook={figureLook}
          isPlaying={isPlaying}
          selectedEntityId={selectedEntityId}
          uiFrame={uiFrame}
          frameRef={frameRef}
          evaluateTick60fps={evaluateTick60fps}
        />

        {/* 1. Shared Diorama Scene (Lighting, Floor or Textured Set, Entities) */}
        <BlueprintStageScene
          score={score}
          frameRef={frameRef}
          uiFrame={uiFrame}
          onSelectEntity={onSelectEntity}
          onFocusEntity={onFocusEntity}
          look={look}
          figureLook={figureLook}
        />

        {/* 2. Viewport Observer Camera & Free-Orbit Handover Rig */}
        <ObserverCameraRig
          cameraMode={cameraMode}
          isPlaying={isPlaying}
          frameRef={frameRef}
          uiFrame={uiFrame}
          lastManualSeekIdRef={lastManualSeekIdRef}
          onFreeOrbitPoseChange={onFreeOrbitPoseChange}
          focusRequest={focusRequest}
          resetTransform={resetTransform}
          resetRequest={resetRequest}
        />

        {/* 3. Illustrative Stage Camera with Rectangular Film Gate Frustum */}
        <StageCameraRig
          frameRef={frameRef}
          cameraMode={cameraMode}
          uiFrame={uiFrame}
          onSelectStageCamera={onSelectStageCamera}
        />

        {/* 4. Markers: the selected entity, and the hovered one */}
        <SelectionRing frameRef={frameRef} entityId={selectedEntityId} />
        <HoverRing
          frameRef={frameRef}
          selectedEntityId={selectedEntityId}
          color={HOVER_RING_COLOR[look].core}
          haloColor={HOVER_RING_COLOR[look].halo}
        />
      </Canvas>

      {/* Hover tooltip: its text and position are written imperatively from the hover channel.
          The anchor carries that imperative translate3d; the body below it owns the entrance. */}
      <div ref={tooltipRef} hidden aria-hidden="true" className={UI_TOKENS.layout.stageTooltipAnchor}>
        <div className={UI_TOKENS.layout.stageTooltip}>
          <span
            ref={tooltipLabelRef}
            className="block text-normal font-semibold leading-tight text-text-main"
          />
          <span
            ref={tooltipHintRef}
            className="mt-0.5 block text-mini leading-tight text-text-faint"
          />
        </div>
      </div>
    </div>
  );
};
