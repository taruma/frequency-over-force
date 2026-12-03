import type { StageScore } from '../stage';
import type { BoundCue, CompiledEntity, CompiledShot } from './types';

/**
 * Deterministic text → entity mention table. Word-boundary anchored so `Mark` matches
 * the character but `marks` (floor spike marks) does not.
 */
export const MENTION_PATTERNS: ReadonlyArray<{ entityId: string; pattern: RegExp }> = [
  { entityId: 'mark', pattern: /\bMark\b/ },
  { entityId: 'robert', pattern: /\bRobert\b/ },
  { entityId: 'metronome', pattern: /\bmetronome\b/i },
  { entityId: 'desk', pattern: /\bdesk\b/i },
  { entityId: 'lamp', pattern: /\blamp\b/i },
  { entityId: 'chalkboard', pattern: /\bchalkboard\b/i },
  { entityId: 'papers', pattern: /\b(papers?|manuscript|notes)\b/i },
];

const OVERLAP_EPSILON = 1e-6;

export function findMentionedEntities(text: string): string[] {
  return MENTION_PATTERNS.filter((m) => m.pattern.test(text)).map((m) => m.entityId);
}

export function buildShots(score: StageScore): CompiledShot[] {
  return score.shots.map((shot) => {
    const declared = Object.keys(shot.entities);
    return {
      id: shot.id,
      shotNumber: shot.shotNumber,
      label: shot.label,
      description: shot.description,
      startSec: shot.startSec,
      endSec: shot.endSec,
      entityIds: declared,
      highlightedEntityIds: declared.filter((id) => shot.entities[id]?.highlighted === true),
      cueIds: [],
      subStateIds: [],
    };
  });
}

/** True when a cue window and a shot window overlap (cue ends are inclusive). */
function overlaps(cue: BoundCue, shot: CompiledShot): boolean {
  return cue.startTime < shot.endSec - OVERLAP_EPSILON && cue.endTime > shot.startSec + OVERLAP_EPSILON;
}

/**
 * Fills the bidirectional index: cue ↔ shot, cue ↔ entity, entity ↔ shot,
 * and Sub-State ← cue. Entity links on a cue come from the cue text only; shot
 * context is reachable through `cue.shotIds`, so a dialogue cue about Mark is not
 * silently tagged with every prop visible in the shot.
 */
export function linkAll(
  cues: BoundCue[],
  shots: CompiledShot[],
  score: StageScore,
): { shots: CompiledShot[]; entities: CompiledEntity[] } {
  for (const cue of cues) {
    cue.entityIds = findMentionedEntities(cue.selectedText);
    cue.shotIds = shots.filter((shot) => overlaps(cue, shot)).map((shot) => shot.id);
  }

  for (const shot of shots) {
    const matching = cues.filter((cue) => cue.shotIds.includes(shot.id));
    shot.cueIds = matching.map((cue) => cue.id);
    shot.subStateIds = [...new Set(matching.flatMap((cue) => cue.subStateIds))];
  }

  const entities: CompiledEntity[] = score.entities.map((entity) => ({
    id: entity.id,
    label: entity.label,
    kind: entity.kind,
    cueIds: cues.filter((cue) => cue.entityIds.includes(entity.id)).map((cue) => cue.id),
    shotIds: shots.filter((shot) => shot.entityIds.includes(entity.id)).map((shot) => shot.id),
  }));

  return { shots, entities };
}
