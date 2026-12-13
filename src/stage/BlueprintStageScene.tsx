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
 * textured lecture-hall set, and `figureLook` does the same for the characters.
 * Floor marks keep the blueprint renderer in every combination.
 */

import React, { useMemo } from 'react';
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
import {
  DEFAULT_FIGURE_LOOK,
  DEFAULT_STAGE_LOOK,
  isTexturedFigureEntity,
  isTexturedPropEntity,
  type FigureLook,
  type StageLook,
} from './textured/stageLook';
import { TexturedEntity } from './textured/TexturedEntity';
import { TexturedFigure } from './textured/TexturedFigure';
import { TexturedEnvironment } from './textured/TexturedEnvironment';
import { TexturedStageSet } from './textured/TexturedStageSet';
import { getPickableEntityIds } from './pickableEntities';

export interface BlueprintStageSceneProps {
  score: StageScore;
  frameRef: React.RefObject<StageFrame>;
  uiFrame: StageFrame;
  onSelectEntity?: (entityId: string) => void;
  /** Double-click: frame an entity in free orbit. */
  onFocusEntity?: (entityId: string) => void;
  look?: StageLook;
  figureLook?: FigureLook;
  /**
   * False for a scene that only renders, such as the Stage Cam monitor: nothing answers the
   * pointer and nothing publishes on the shared hover channel, so the main diorama's tooltip,
   * ring and cursor stay the main canvas's alone.
   */
  interactive?: boolean;
}

export const BlueprintStageScene: React.FC<BlueprintStageSceneProps> = ({
  score,
  frameRef,
  uiFrame,
  onSelectEntity,
  onFocusEntity,
  look = DEFAULT_STAGE_LOOK,
  figureLook = DEFAULT_FIGURE_LOOK,
  interactive = true,
}) => {
  const stageDisplay = DEFAULT_STAGE_DISPLAY_OPTIONS;
  // A non-interactive scene hands no object a pointer handler, which is also what keeps it
  // off the hover channel.
  const onSelect = interactive ? onSelectEntity : undefined;
  const onFocus = interactive ? onFocusEntity : undefined;
  const isTextured = look === 'textured';
  const isFigureTextured = figureLook === 'textured';
  const visibleEntities = uiFrame.entitiesList.filter((ent) =>
    isEntityVisuallyVisible(ent.def, stageDisplay)
  );
  // Only what the blocking or a shot uses answers the pointer; the rest is set dressing.
  const pickableEntityIds = useMemo(() => getPickableEntityIds(score), [score]);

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

      {/* Directional Character Mannequins or Textured Figures, Floor Marks & Stage Props */}
      {visibleEntities.map((entityState) => {
        if (isTextured && isTexturedPropEntity(entityState.id)) {
          return (
            <TexturedEntity
              key={entityState.id}
              entityId={entityState.id}
              initialState={entityState}
              frameRef={frameRef}
              uiFrame={uiFrame}
              onSelect={onSelect}
              onFocus={onFocus}
              pickable={interactive && pickableEntityIds.has(entityState.id)}
            />
          );
        }
        if (
          isFigureTextured &&
          entityState.def.kind === 'character' &&
          isTexturedFigureEntity(entityState.id)
        ) {
          return (
            <TexturedFigure
              key={entityState.id}
              entityId={entityState.id}
              initialState={entityState}
              frameRef={frameRef}
              uiFrame={uiFrame}
              showArrows={stageDisplay.showArrows}
              onSelect={onSelect}
              onFocus={onFocus}
              pickable={interactive && pickableEntityIds.has(entityState.id)}
            />
          );
        }
        return (
          <DirectionalMannequin
            key={entityState.id}
            entityId={entityState.id}
            initialState={entityState}
            frameRef={frameRef}
            uiFrame={uiFrame}
            onSelect={onSelect}
            onFocus={onFocus}
            pickable={interactive && pickableEntityIds.has(entityState.id)}
            showArrows={stageDisplay.showArrows}
            showFootprints={stageDisplay.showFootprints}
          />
        );
      })}
    </group>
  );
};
