// Adapted from stageflow/stageplay src/stage/BlueprintStageScene.tsx (read-only reference).
/**
 * Reusable 3D Blueprint Stage Scene.
 * Renders studio lighting, the metric floor grid, and directional entity mannequins.
 *
 * Trimmed from the StageFlow original:
 *   - `StageEnvironmentSkin` / `StageSkinEnvironmentLighting` (dropped .glb skins) removed.
 *   - Label display mode and theme category props removed (fixed light theme, no labels).
 *
 * The `look` prop switches between the blueprint diorama and the procedurally
 * textured lecture-hall set. Characters and floor marks keep the blueprint
 * renderer in both looks; only the score's props change appearance.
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
import { isTexturedPropEntity, type StageLook } from './textured/stageLook';
import { TexturedEntity } from './textured/TexturedEntity';
import { TexturedEnvironment } from './textured/TexturedEnvironment';
import { TexturedStageSet } from './textured/TexturedStageSet';

export interface BlueprintStageSceneProps {
  score: StageScore;
  frameRef: React.RefObject<StageFrame>;
  uiFrame: StageFrame;
  onSelectEntity?: (entityId: string) => void;
  look?: StageLook;
}

export const BlueprintStageScene: React.FC<BlueprintStageSceneProps> = ({
  score,
  frameRef,
  uiFrame,
  onSelectEntity,
  look = 'blueprint',
}) => {
  const stageDisplay = DEFAULT_STAGE_DISPLAY_OPTIONS;
  const isTextured = look === 'textured';
  const visibleEntities = uiFrame.entitiesList.filter((ent) =>
    isEntityVisuallyVisible(ent.def, stageDisplay)
  );

  return (
    <group>
      {isTextured ? (
        <>
          {/* Image-based lighting + static lecture-hall architecture */}
          <TexturedEnvironment />
          <TexturedStageSet score={score} />
        </>
      ) : (
        <>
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
        </>
      )}

      {/* Directional Character Mannequins, Floor Marks & Stage Props */}
      {visibleEntities.map((entityState) =>
        isTextured && isTexturedPropEntity(entityState.id) ? (
          <TexturedEntity
            key={entityState.id}
            entityId={entityState.id}
            initialState={entityState}
            frameRef={frameRef}
            uiFrame={uiFrame}
            onSelect={onSelectEntity}
          />
        ) : (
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
        )
      )}
    </group>
  );
};
