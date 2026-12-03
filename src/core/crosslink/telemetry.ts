import type { StageFrame, Vec3 } from '../stage';
import type { FofDataset } from '../dataset';

export interface EntityTelemetry {
  entityId: string;
  label: string;
  kind: string;
  position: Vec3;
  rotationYDeg: number;
  pitchDeg: number;
  blockingCueId: string | null;
  highlighted: boolean;
  note: string | null;
  shotId: string | null;
  shotLabel: string | null;
  lensMm: number;
  dofPreset: string;
  apertureFStop: number;
  focusDistanceM: number;
}

const RAD_TO_DEG = 180 / Math.PI;

/**
 * Blocking and optical telemetry for one entity at the frame's timestamp.
 * Pure: reads the evaluated frame and the compiled dataset, allocates one object.
 */
export function buildEntityTelemetry(
  dataset: FofDataset,
  frame: StageFrame,
  entityId: string,
): EntityTelemetry | null {
  const compiled = dataset.entities.find((entity) => entity.id === entityId);
  const state = frame.entitiesById.get(entityId);
  if (!compiled || !state) return null;

  const shot = frame.activeShot;
  const dof = frame.stageCamera.dof;

  return {
    entityId,
    label: compiled.label,
    kind: compiled.kind,
    position: state.position,
    rotationYDeg: state.rotationYRad * RAD_TO_DEG,
    pitchDeg: (state.pitchRad ?? 0) * RAD_TO_DEG,
    blockingCueId: state.cueId ?? null,
    highlighted: state.highlighted,
    note: state.note ?? null,
    shotId: shot?.id ?? null,
    shotLabel: shot?.label ?? null,
    lensMm: frame.stageCamera.transform.pose.focalLengthMm,
    dofPreset: dof.preset,
    apertureFStop: dof.apertureFStop,
    focusDistanceM: dof.focusDistanceM,
  };
}
