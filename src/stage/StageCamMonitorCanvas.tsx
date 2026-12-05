// Adapted from stageflow/stageplay src/stage/StageCamMonitorCanvas.tsx (read-only reference).
/**
 * Stage Cam monitor: a second, non-interactive WebGL canvas that renders the shared diorama
 * scene through the illustrative Stage Camera's lens.
 *
 * Performance architecture:
 *   - It never evaluates the frame. The diorama canvas owns the single 60fps evaluator; this
 *     canvas only reads `frameRef` and the committed `uiFrame`, so the master clock and the
 *     60fps tier stay single-instance.
 *   - `frameloop` is 'always' while playing and 'demand' while paused, so a paused, idle
 *     observatory still draws nothing.
 *   - The window that hosts it mounts the canvas only while it is shown, so a hidden monitor
 *     costs no context, no textures and no loop.
 *   - The scene is mounted non-interactive: no pointer handlers, and nothing published on the
 *     shared hover channel.
 */

import React, { useLayoutEffect, useMemo } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import type { StageFrame, StageScore } from '../core/stage/types';
import { BlueprintStageScene } from './BlueprintStageScene';
import { StageCamViewRig } from './StageCamViewRig';
import { getDioramaThemeColors } from './dioramaTheme';
import {
  TEXTURED_LOOK_FOG_FAR,
  TEXTURED_LOOK_FOG_NEAR,
  type FigureLook,
  type StageLook,
} from './textured/stageLook';

export interface StageCamMonitorCanvasProps {
  score: StageScore;
  frameRef: React.RefObject<StageFrame>;
  uiFrame: StageFrame;
  isPlaying: boolean;
  look: StageLook;
  figureLook: FigureLook;
}

/**
 * Demand-mode scheduler: while paused, a frame is requested whenever the React snapshot, the
 * score, a look or the canvas size changes. While playing, the 60fps tick already renders
 * every frame, so nothing is requested.
 */
const MonitorDemandInvalidator: React.FC<{
  score: StageScore;
  uiFrame: StageFrame;
  look: StageLook;
  figureLook: FigureLook;
  isPlaying: boolean;
}> = ({ score, uiFrame, look, figureLook, isPlaying }) => {
  const invalidate = useThree((state) => state.invalidate);
  const size = useThree((state) => state.size);

  useLayoutEffect(() => {
    if (isPlaying) return;
    invalidate();
  }, [score, uiFrame, look, figureLook, isPlaying, size.width, size.height, invalidate]);

  return null;
};

export const StageCamMonitorCanvas: React.FC<StageCamMonitorCanvasProps> = ({
  score,
  frameRef,
  uiFrame,
  isPlaying,
  look,
  figureLook,
}) => {
  const themeColors = useMemo(() => getDioramaThemeColors(), []);
  const glConfig = useMemo(
    () => ({ antialias: true, powerPreference: 'high-performance' as const }),
    []
  );
  // Capped below the diorama's own [1, 1.5]: a small monitor gains nothing from more pixels.
  const dpr = useMemo<[number, number]>(() => [1, 1.25], []);
  const isTextured = look === 'textured';

  return (
    <div className="relative h-full w-full overflow-hidden bg-app select-none">
      <Canvas
        frameloop={isPlaying ? 'always' : 'demand'}
        gl={glConfig}
        dpr={dpr}
        camera={{ fov: uiFrame.stageCamera.transform.fovDeg, near: 0.1, far: 250 }}
      >
        <MonitorDemandInvalidator
          score={score}
          uiFrame={uiFrame}
          look={look}
          figureLook={figureLook}
          isPlaying={isPlaying}
        />
        {/* Opaque: the diorama's canvas is transparent over a page backdrop, a camera monitor
            is not. Fog matches, so geometry fades into the same tone. */}
        <color attach="background" args={[themeColors.fog]} />
        <fog
          attach="fog"
          args={[
            themeColors.fog,
            isTextured ? TEXTURED_LOOK_FOG_NEAR : 45,
            isTextured ? TEXTURED_LOOK_FOG_FAR : 160,
          ]}
        />
        <BlueprintStageScene
          score={score}
          frameRef={frameRef}
          uiFrame={uiFrame}
          look={look}
          figureLook={figureLook}
          interactive={false}
        />
        <StageCamViewRig frameRef={frameRef} uiFrame={uiFrame} />
      </Canvas>
    </div>
  );
};
