import type {
  BoundCue,
  CompiledEntity,
  CompiledShot,
  FofDataset,
  ScriptSubState,
} from '../dataset';

/** The four-part target a cue or Sub-State resolves to for 3D focus. */
export interface CueFocusTarget {
  cue: BoundCue;
  subStates: ScriptSubState[];
  entityIds: string[];
  shotIds: string[];
  /** Camera slot from the Sub-State tag, e.g. `CAM 01`, when the cue is a camera cue. */
  cameraSlot: string | null;
}

export interface EntityFocusTarget {
  entity: CompiledEntity;
  shots: CompiledShot[];
  cues: BoundCue[];
  subStates: ScriptSubState[];
}

export function findEntityById(dataset: FofDataset, entityId: string): CompiledEntity | undefined {
  return dataset.entities.find((entity) => entity.id === entityId);
}

export function findShotById(dataset: FofDataset, shotId: string): CompiledShot | undefined {
  return dataset.shots.find((shot) => shot.id === shotId);
}

export function findSubStateById(dataset: FofDataset, subStateId: string): ScriptSubState | undefined {
  for (const part of dataset.parts) {
    for (const macro of part.macroStates) {
      const hit = macro.subStates.find((subState) => subState.id === subStateId);
      if (hit) return hit;
    }
  }
  return undefined;
}

export function findCueById(dataset: FofDataset, cueId: string): BoundCue | undefined {
  return dataset.cues.find((cue) => cue.id === cueId);
}

/** Cues whose text names the entity, in canonical cue order. */
export function findCuesForEntity(dataset: FofDataset, entityId: string): BoundCue[] {
  return dataset.cues.filter((cue) => cue.entityIds.includes(entityId));
}

/** Shots that declare the entity in the score. */
export function findShotsForEntity(dataset: FofDataset, entityId: string): CompiledShot[] {
  return dataset.shots.filter((shot) => shot.entityIds.includes(entityId));
}

/** Sub-States illuminated by any cue that names the entity. */
export function findSubStatesForEntity(dataset: FofDataset, entityId: string): ScriptSubState[] {
  const all = dataset.parts.flatMap((part) => part.macroStates.flatMap((macro) => macro.subStates));
  return all.filter((subState) => subState.entityIds.includes(entityId));
}

/** Cues whose primary or secondary Sub-State is `subStateId`. */
export function findCuesForSubState(dataset: FofDataset, subStateId: string): BoundCue[] {
  return dataset.cues.filter((cue) => cue.subStateIds.includes(subStateId));
}

/** Cues active at `t` that name the entity. */
export function findActiveCuesForEntity(
  dataset: FofDataset,
  entityId: string,
  t: number,
): BoundCue[] {
  return findCuesForEntity(dataset, entityId).filter(
    (cue) => t >= cue.startTime && t <= cue.endTime,
  );
}

/** Sub-States of the cues active at `t` that name the entity. */
export function findActiveSubStatesForEntity(
  dataset: FofDataset,
  entityId: string,
  t: number,
): ScriptSubState[] {
  const ids = new Set(
    findActiveCuesForEntity(dataset, entityId, t).flatMap((cue) => cue.subStateIds),
  );
  const all = dataset.parts.flatMap((part) => part.macroStates.flatMap((macro) => macro.subStates));
  return all.filter((subState) => ids.has(subState.id));
}

/** Everything a cue points at in the 3D stage. */
export function resolveCueFocus(dataset: FofDataset, cueId: string): CueFocusTarget | null {
  const cue = findCueById(dataset, cueId);
  if (!cue) return null;

  const subStates = cue.subStateIds
    .map((id) => findSubStateById(dataset, id))
    .filter((subState): subState is ScriptSubState => subState !== undefined);

  const cameraSubState = subStates.find((subState) => subState.kind === 'camera');
  return {
    cue,
    subStates,
    entityIds: cue.entityIds,
    shotIds: cue.shotIds,
    cameraSlot: cameraSubState?.tag ?? null,
  };
}

/** Everything an entity points at in the script and cue layers. */
export function resolveEntityFocus(dataset: FofDataset, entityId: string): EntityFocusTarget | null {
  const entity = findEntityById(dataset, entityId);
  if (!entity) return null;
  return {
    entity,
    shots: findShotsForEntity(dataset, entityId),
    cues: findCuesForEntity(dataset, entityId),
    subStates: findSubStatesForEntity(dataset, entityId),
  };
}

/** Bounded playback window for 1-click cue looping. */
export function cueLoopWindow(cue: BoundCue): { startSec: number; endSec: number } {
  return { startSec: cue.startTime, endSec: cue.endTime };
}

/** Camera slot tag of a Sub-State (`CAM 01`), or null when it is not a camera Sub-State. */
export function cameraSlotOfSubState(subState: ScriptSubState): string | null {
  return subState.kind === 'camera' ? (subState.tag ?? null) : null;
}
