import { describe, expect, it } from 'vitest';
import { computeStageFrame } from '../src/core/stage';
import { computeRotatedSubAnchorPoint } from '../src/core/stage/cameraTargetResolver';
import { loadScore } from './helpers/loadSources';

const score = loadScore();
const DEG = Math.PI / 180;

function entityAt(t: number, id: string) {
  const state = computeStageFrame(t, score).entitiesById.get(id);
  if (!state) throw new Error(`Missing entity "${id}" at t=${t}`);
  return state;
}

const posAt = (t: number, id: string) => entityAt(t, id).position;

describe('blocking gap semantics (SPEC.md §5.3.1)', () => {
  it('holds the last finished pose across a Mark gap', () => {
    // mark-04 ends at 8.5s at [-2.08, 0.30, -0.05]; mark-05 starts at 13.6s.
    expect(posAt(10, 'mark')).toEqual({ x: -2.08, y: 0.3, z: -0.05 });
    expect(posAt(12, 'mark')).toEqual(posAt(10, 'mark'));
    // Proof it holds rather than resetting to the entity definition pose.
    expect(posAt(10, 'mark')).not.toEqual(score.entities.find((e) => e.id === 'mark')?.position);
  });

  it('holds the last finished pose across a Robert gap', () => {
    // robert-02 ends at 13.6s at [1.28, 0.30, -0.20]; robert-03 starts at 17.4s.
    expect(posAt(15, 'robert')).toEqual({ x: 1.28, y: 0.3, z: -0.2 });
    expect(posAt(15, 'robert')).not.toEqual(score.entities.find((e) => e.id === 'robert')?.position);
  });

  it('labels gap frames with a synthetic hold cue', () => {
    expect(entityAt(10, 'mark').cueId).toMatch(/^hold:/);
  });
});

describe('metronome pose semantics (SPEC.md §5.3.2)', () => {
  it('uses the base definition pose before its first blocking cue', () => {
    expect(posAt(0, 'metronome')).toEqual({ x: 1.65, y: 1.48, z: -0.2 });
    expect(posAt(10.9, 'metronome')).toEqual({ x: 1.65, y: 1.48, z: -0.2 });
  });

  it('holds the placed-on-desk pose after its last blocking cue', () => {
    expect(posAt(19.125, 'metronome')).toEqual({ x: 0.25, y: 1.22, z: 0.18 });
    expect(posAt(40, 'metronome')).toEqual({ x: 0.25, y: 1.22, z: 0.18 });
  });
});

describe('entity anchoring convention (SPEC.md §5.3.3)', () => {
  it('treats position as the entity base, so the metronome rests on the desk top', () => {
    const desk = score.entities.find((e) => e.id === 'desk');
    expect(desk).toBeDefined();
    const deskTopY = (desk?.position.y ?? 0) + (desk?.height ?? 0);
    expect(deskTopY).toBeCloseTo(1.22, 6);
    expect(posAt(40, 'metronome').y).toBeCloseTo(deskTopY, 6);
  });

  it('places a prop center sub-anchor half a height above position.y', () => {
    const metronome = entityAt(40, 'metronome');
    const height = metronome.size?.y ?? metronome.def.height;
    expect(height).toBeCloseTo(0.28, 6);

    const width = metronome.size?.x ?? metronome.def.width ?? 0;
    const center = computeRotatedSubAnchorPoint(
      metronome.position,
      'prop',
      width,
      height,
      0,
      0,
      0,
      undefined,
      metronome.pivotRatio ?? 0,
    );
    expect(center.y).toBeCloseTo(1.22 + height / 2, 6);
  });
});

describe('entity-relative camera anchors (SPEC.md §5.3.5)', () => {
  it('resolves a single-entity sub-anchor target (shot-02 → mark.chest)', () => {
    const frame = computeStageFrame(3.5, score);
    expect(frame.activeShot?.id).toBe('shot-02');

    const mark = entityAt(3.5, 'mark');
    const markHeight = mark.size?.y ?? mark.def.height;
    const target = frame.stageCamera.transform.target;

    // The default stage-camera target is [0, 1.65, 0]; a resolved anchor must leave it.
    expect(target.x).toBeLessThan(-0.5);
    expect(target.y).toBeGreaterThan(mark.position.y);
    expect(target.y).toBeLessThan(mark.position.y + markHeight);
  });

  it('resolves a multi-entity centroid target (shot-05 → [lamp, robert.chest])', () => {
    const frame = computeStageFrame(21, score);
    expect(frame.activeShot?.id).toBe('shot-05');

    const lamp = entityAt(21, 'lamp');
    const robert = entityAt(21, 'robert');
    const target = frame.stageCamera.transform.target;

    const minX = Math.min(lamp.position.x, robert.position.x);
    const maxX = Math.max(lamp.position.x, robert.position.x);
    expect(target.x).toBeGreaterThan(minX - 0.3);
    expect(target.x).toBeLessThan(maxX + 0.3);
    expect(target.x).toBeGreaterThan(0.3); // not the default origin target
  });

  it('applies the authored lens and spherical pose for a cut shot', () => {
    const frame = computeStageFrame(3.5, score);
    const pose = frame.stageCamera.transform.pose;
    expect(pose.focalLengthMm).toBe(85);
    expect(pose.distance).toBeCloseTo(5.4, 6);
    expect(pose.pitch).toBeCloseTo(-2 * DEG, 6);
    expect(pose.yaw).toBeCloseTo(82 * DEG, 6);
    expect(frame.stageCamera.transform.fovDeg).toBeGreaterThan(0);
  });
});

describe('depth-of-field evaluation', () => {
  it('enables DoF for a shallow f/2.8 shot with an entity focus', () => {
    const dof = computeStageFrame(3.5, score).stageCamera.dof;
    expect(dof.preset).toBe('shallow');
    expect(dof.apertureFStop).toBeCloseTo(2.8, 6);
    expect(dof.enabled).toBe(true);
    expect(dof.hasExplicitFocus).toBe(true);
    expect(dof.focusDistanceM).toBeGreaterThan(0);
  });

  it('disables DoF for a deep-focus shot', () => {
    const dof = computeStageFrame(30, score).stageCamera.dof;
    expect(dof.preset).toBe('deep');
    expect(dof.enabled).toBe(false);
  });
});
