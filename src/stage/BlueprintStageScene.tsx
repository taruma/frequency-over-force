// Adapted from stageflow/stageplay src/stage/BlueprintStageScene.tsx (read-only reference).
/**
 * Reusable 3D Blueprint Stage Scene.
 * Renders studio lighting, the metric floor grid, and directional entity mannequins.
 *
 * Trimmed from the StageFlow original:
 *   - `StageEnvironmentSkin` / `StageSkinEnvironmentLighting` (dropped .glb skins) removed.
 *   - Label display mode and theme category props removed (fixed light theme, no labels).
 */

import React from 'react';
import type {
  StageFrame,
  StageScore,
} from '../core/stage/types';
import {
  DEFAULT_STAGE_DISPLAY_OPTIONS,
  isEntityVisuallyVisible,
} from '../core/stage/stageDisplayOptions';
import { BlueprintFloorGrid } from './BlueprintFloorGrid';
import { DirectionalMannequin } from './DirectionalMannequin';

export interface BlueprintStageSceneProps {
  score: StageScore;
  frameRef: React.RefObject<StageFrame>;
  uiFrame: StageFrame;
  onSelectEntity?: (entityId: string) => void;
}

export const BlueprintStageScene: React.FC<BlueprintStageSceneProps> = ({
  score,
  frameRef,
  uiFrame,
  onSelectEntity,
}) => {
  const stageDisplay = DEFAULT_STAGE_DISPLAY_OPTIONS;
  const visibleEntities = uiFrame.entitiesList.filter((ent) =>
    isEntityVisuallyVisible(ent.def, stageDisplay)
  );

  return (
    <group>
      {/* Studio Lighting */}
      <ambientLight intensity={0.75} />
      <directionalLight position={[6, 12, 8]} intensity={1.1} />
      <directionalLight
        position={[-6, 8, -6]}
        intensity={0.45}
        color="#38bdf8"
      />

      {/* Metric Blueprint Stage Floor Grid */}
      <BlueprintFloorGrid
        width={score.stage.width}
        depth={score.stage.depth}
        gridStep={score.stage.gridStep}
        floorMode={stageDisplay.floorMode}
      />

      {/* Directional Character Mannequins & Stage Props */}
      {visibleEntities.map((entityState) => (
        <DirectionalMannequin
          key={entityState.id}
          entityId={entityState.id}
          initialState={entityState}
          frameRef={frameRef}
          uiFrame={uiFrame}
          onSelect={onSelectEntity}
          showArrows={stageDisplay.showArrows}
          showFootprints={stageDisplay.showFootprints}
        />
      ))}
    </group>
  );
};
