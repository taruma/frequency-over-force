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
 *   - In demand mode frames are only requested on prop changes, resize and explicit
 *     orbit interaction - never on a timer.
 */

import React, { useCallback, useMemo } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import type {
  CameraViewMode,
  SphericalPose,
  StageFrame,
  StageScore,
} from '../core/stage/types';
import { BlueprintStageScene } from './BlueprintStageScene';
import { ObserverCameraRig } from './ObserverCameraRig';
import { StageCameraRig } from './StageCameraRig';
import { SelectionRing } from './SelectionRing';
import { getDioramaThemeColors } from './dioramaTheme';
import { STAGE_FRAME_PRIORITY } from './stageSyncGate';
import {
  TEXTURED_LOOK_BACKGROUND,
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
  onSelectEntity?: (entityId: string) => void;
  onSelectStageCamera?: () => void;
  selectedEntityId?: string | null;
  focusRequest?: { entityId: string; seq: number } | null;
  /** Blueprint diorama (default) or the procedurally textured lecture hall. */
  look: StageLook;
  /** Blueprint mannequins (default) or the procedurally textured figures. */
  figureLook: FigureLook;
}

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
 * snapshot, the score, the camera mode, the stage or figure look or the canvas
 * size changes while paused.
 */
const CanvasDemandInvalidator: React.FC<{
  score: StageScore;
  cameraMode: CameraViewMode;
  look: StageLook;
  figureLook: FigureLook;
  isPlaying: boolean;
  uiFrame: StageFrame;
  frameRef: React.RefObject<StageFrame>;
  evaluateTick60fps: () => StageFrame;
}> = ({
  score,
  cameraMode,
  look,
  figureLook,
  isPlaying,
  uiFrame,
  frameRef,
  evaluateTick60fps,
}) => {
  const invalidate = useThree((state) => state.invalidate);
  const size = useThree((state) => state.size);

  React.useLayoutEffect(() => {
    if (isPlaying) return;
    const frame = evaluateTick60fps();
    if (frame) frameRef.current = frame;
    invalidate();
  }, [
    score,
    cameraMode,
    look,
    figureLook,
    isPlaying,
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
  powerPreference: 'high-performance';
  preserveDrawingBuffer: boolean;
} {
  return {
    antialias: true,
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
  onSelectStageCamera,
  selectedEntityId = null,
  focusRequest = null,
  look,
  figureLook,
}) => {
  const themeColors = useMemo(() => getDioramaThemeColors(), []);
  const glConfig = useMemo(() => resolveDioramaGlOptions(), []);
  const dpr = useMemo<[number, number]>(() => [1, 1.5], []);
  const isTextured = look === 'textured';

  // The parent owns the clock; the canvas only asks for the evaluated frame.
  const handleEvaluateTick = useCallback(() => {
    const frame = evaluateTick60fps();
    if (frame) frameRef.current = frame;
  }, [evaluateTick60fps, frameRef]);

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        userSelect: 'none',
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
      >
        <color
          attach="background"
          args={[isTextured ? TEXTURED_LOOK_BACKGROUND : themeColors.bg]}
        />
        <fog
          attach="fog"
          args={[
            isTextured ? TEXTURED_LOOK_BACKGROUND : themeColors.fog,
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
        />

        {/* 3. Illustrative Stage Camera with Rectangular Film Gate Frustum */}
        <StageCameraRig
          frameRef={frameRef}
          cameraMode={cameraMode}
          uiFrame={uiFrame}
          onSelectStageCamera={onSelectStageCamera}
        />

        {/* 4. Selection ring following the selected entity */}
        <SelectionRing frameRef={frameRef} entityId={selectedEntityId} />
      </Canvas>
    </div>
  );
};
