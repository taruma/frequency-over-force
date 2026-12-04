/**
 * Which score entities the diorama lets the pointer pick.
 *
 * Pure module: no React, three or DOM imports, so the rule is unit-testable.
 */

import type { StageScore } from '../core/stage/types';

/**
 * Ids of the entities the blocking or a shot uses.
 *
 * Everything else is set dressing (the riser, the chalkboard, the desk, the lamp, the
 * floor marks). It carries no pointer handlers, so the pointer passes through it to
 * whatever stands behind, and a click on it clears the selection like a click on the
 * empty stage.
 */
export function getPickableEntityIds(score: StageScore): ReadonlySet<string> {
  const ids = new Set<string>();
  for (const cue of score.blocking ?? []) ids.add(cue.entityId);
  for (const shot of score.shots) {
    for (const entityId of Object.keys(shot.entities ?? {})) ids.add(entityId);
  }
  return ids;
}

/** Names of the pickable entities, in score order, for the Inspector's empty state. */
export function getPickableEntityLabels(score: StageScore): string[] {
  const ids = getPickableEntityIds(score);
  return score.entities.filter((entity) => ids.has(entity.id)).map((entity) => entity.label);
}
