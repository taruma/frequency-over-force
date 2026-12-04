import { describe, expect, it } from 'vitest';
import { DEG_TO_RAD, FRONT_VIEW_POSE } from '../src/core/stage/constants';
import { sphericalToCartesian } from '../src/core/stage/sphericalMath';
import type { CameraTransform3D, Vec3 } from '../src/core/stage/types';

/** The textured lecture hall's shell (src/stage/textured/TexturedStageSet.tsx), in meters. */
const HALL = { halfWidth: 5.6, frontZ: 7.6, backZ: -2.16, ceilingY: 5.2 } as const;

const FRONT_VIEW = sphericalToCartesian(FRONT_VIEW_POSE);

function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function unit(v: Vec3): Vec3 {
  const length = Math.hypot(v.x, v.y, v.z);
  return { x: v.x / length, y: v.y / length, z: v.z / length };
}

/**
 * Where a world point lands in a view: its depth along the sightline and its position as a
 * fraction of the half frame, so -1..1 is the frame at the view's own aspect ratio.
 */
function project(
  view: CameraTransform3D,
  point: Vec3,
): { x: number; y: number; depth: number } {
  const forward = unit(sub(view.target, view.position));
  const right = unit(cross(forward, view.up));
  const up = cross(right, forward);
  const relative = sub(point, view.position);
  const depth = dot(relative, forward);
  const tanVertical = Math.tan((view.fovDeg * DEG_TO_RAD) / 2);
  const tanHorizontal = tanVertical * view.aspectRatio;
  return {
    x: dot(relative, right) / depth / tanHorizontal,
    y: dot(relative, up) / depth / tanVertical,
    depth,
  };
}

describe('reset view front pose', () => {
  it('looks straight at the stage from the house side', () => {
    expect(FRONT_VIEW_POSE.yaw).toBe(0);
    expect(FRONT_VIEW_POSE.roll).toBe(0);
    expect(FRONT_VIEW.position.x).toBeCloseTo(0, 6);
    // Outside the hall's front wall, on the audience's side of the stage.
    expect(FRONT_VIEW.position.z).toBeGreaterThan(HALL.frontZ);
    // Almost level: a front-of-house wide shot, not the old 3/4 architectural overview.
    expect(Math.abs(FRONT_VIEW_POSE.pitch)).toBeLessThan(10 * DEG_TO_RAD);
    expect(FRONT_VIEW_POSE.focalLengthMm).toBe(35);
  });

  it('centres the stage and its chalkboard in the frame', () => {
    expect(project(FRONT_VIEW, { x: 0, y: 0.3, z: -0.35 }).x).toBeCloseTo(0, 6);
    expect(project(FRONT_VIEW, { x: 0, y: 2.2, z: -2.05 }).x).toBeCloseTo(0, 6);
  });

  it('keeps the whole hall inside the frame, with a sliver of backdrop on every side', () => {
    for (const x of [-HALL.halfWidth, HALL.halfWidth]) {
      for (const y of [0, HALL.ceilingY]) {
        for (const z of [HALL.frontZ, HALL.backZ]) {
          const corner = project(FRONT_VIEW, { x, y, z });
          expect(corner.depth).toBeGreaterThan(0);
          expect(Math.abs(corner.x)).toBeLessThan(0.95);
          expect(Math.abs(corner.y)).toBeLessThan(0.95);
        }
      }
    }
  });

  it('centres the hall top to bottom', () => {
    // The hall's near edges are the extremes of its silhouette: the ceiling's front edge is
    // its top and the floor's front edge its bottom, so equal margins mean opposite fractions.
    const top = project(FRONT_VIEW, { x: 0, y: HALL.ceilingY, z: HALL.frontZ }).y;
    const bottom = project(FRONT_VIEW, { x: 0, y: 0, z: HALL.frontZ }).y;
    expect(top).toBeCloseTo(-bottom, 2);
  });

  it('sees the floor from above and the ceiling from below', () => {
    expect(FRONT_VIEW.position.y).toBeGreaterThan(2);
    expect(FRONT_VIEW.position.y).toBeLessThan(HALL.ceilingY);
    expect(project(FRONT_VIEW, { x: 0, y: 0, z: HALL.frontZ }).y).toBeLessThan(0);
    expect(project(FRONT_VIEW, { x: 0, y: HALL.ceilingY, z: HALL.frontZ }).y).toBeGreaterThan(0);
  });
});
