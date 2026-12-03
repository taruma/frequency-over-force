// Adapted from stageflow/stageplay src/stage/StageCameraFocusRig.tsx (read-only reference).
/**
 * 3D Depth-of-Field (DoF) Near/Far Limit Brackets & World-Space Focus Target Tether.
 *
 * Renders:
 *   1. StageCameraDofBrackets (local rolled camera space):
 *      - Near Sharpness Limit Frame (D_near) and Far Sharpness Limit Frame (D_far)
 *        scaled imperatively at 60fps in useFrame.
 *   2. StageCameraFocusTether (world space):
 *      - Emerald target beacon at `dof.focusTargetPoint` and dashed tether line
 *        connecting the optical-axis Focus Plane center to off-axis focus subjects.
 *
 * Performance Architecture:
 *   - Imperative 60fps transform updates in useFrame (0 React re-renders).
 *   - Automatically hides brackets when `dof.enabled === false` (`dof: 'deep'`).
 *   - Hot path is allocation free: the gate result and the gate dimensions are written
 *     into module-scope scratch objects instead of returning fresh objects.
 */

import React, { useEffect, useRef, useMemo, useLayoutEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import type { StageFrame } from '../core/stage/types';
import {
  BLUEPRINT_PALETTE,
  DEFAULT_ASPECT_RATIO,
  FULL_FRAME_SENSOR_WIDTH_MM,
  OPTICS_DOF_DEFAULTS,
} from '../core/stage/constants';
import { clampFocalLengthMm } from '../core/stage/opticsMath';
import {
  resolveGatedStateInto,
  STAGE_FRAME_PRIORITY,
  type GatedStateSlot,
} from './stageSyncGate';

const UNIT_PLANE_FRAME: Array<[number, number, number]> = [
  [-1, 1, 0],
  [1, 1, 0],
  [1, -1, 0],
  [-1, -1, 0],
  [-1, 1, 0],
];

/** Scratch gate dimensions (no per-frame allocation). */
interface GateHalfExtents {
  halfWidth: number;
  halfHeight: number;
}

const NEAR_GATE: GateHalfExtents = { halfWidth: 0, halfHeight: 0 };
const FAR_GATE: GateHalfExtents = { halfWidth: 0, halfHeight: 0 };

/**
 * Allocation-free mirror of core `computeFrustumGateDimensions`
 * (src/core/stage/opticsMath.ts) used by the 60fps hot path, which must not
 * allocate a fresh result object every frame.
 */
export function computeGateHalfExtents(
  focalLengthMm: number,
  depthMeters: number,
  aspectRatio: number,
  out: GateHalfExtents
): void {
  const f = clampFocalLengthMm(focalLengthMm);
  const safeDepth = Math.max(0.1, depthMeters);
  const safeAspect = aspectRatio > 0.1 ? aspectRatio : DEFAULT_ASPECT_RATIO;
  const sensorHeightMm = FULL_FRAME_SENSOR_WIDTH_MM / safeAspect;
  out.halfWidth = safeDepth * (FULL_FRAME_SENSOR_WIDTH_MM / f) * 0.5;
  out.halfHeight = safeDepth * (sensorHeightMm / f) * 0.5;
}

/** Module-scope scratch gate slot for the boundary-desync gate. */
const CAM_GATE_SLOT: GatedStateSlot<StageFrame['stageCamera']> = {
  state: null as unknown as StageFrame['stageCamera'],
  isDesynced: false,
};

export interface StageCameraDofBracketsProps {
  frameRef: React.RefObject<StageFrame>;
  uiFrame: StageFrame;
  color?: string;
}

export const StageCameraDofBrackets: React.FC<StageCameraDofBracketsProps> = ({
  frameRef,
  uiFrame,
  color = BLUEPRINT_PALETTE.focusTether,
}) => {
  const rootGroupRef = useRef<THREE.Group | null>(null);
  const nearGroupRef = useRef<THREE.Group | null>(null);
  const farGroupRef = useRef<THREE.Group | null>(null);
  const lastSyncedCamRef = useRef<StageFrame['stageCamera'] | null>(null);

  const syncBrackets = (liveFrame: StageFrame | null) => {
    if (!rootGroupRef.current) return;

    resolveGatedStateInto(
      liveFrame?.stageCamera,
      uiFrame.stageCamera,
      lastSyncedCamRef.current,
      (c) => c.shotId,
      CAM_GATE_SLOT
    );
    const cam = CAM_GATE_SLOT.state;
    lastSyncedCamRef.current = cam;
    const dof = cam.dof;

    if (!dof || !dof.enabled) {
      rootGroupRef.current.visible = false;
      return;
    }

    rootGroupRef.current.visible = true;
    const focalLengthMm = cam.transform.pose.focalLengthMm;
    const aspectRatio = cam.transform.aspectRatio;
    const nearDepth = Math.max(0.15, dof.nearLimitM);
    const maxVisFar =
      Math.max(cam.transform.pose.distance, dof.focusDistanceM) +
      OPTICS_DOF_DEFAULTS.MAX_VISUAL_FAR_EXTENSION_M;
    const farDepth = Math.max(
      nearDepth + 0.05,
      Math.min(dof.farLimitM, maxVisFar)
    );

    computeGateHalfExtents(focalLengthMm, nearDepth, aspectRatio, NEAR_GATE);
    computeGateHalfExtents(focalLengthMm, farDepth, aspectRatio, FAR_GATE);

    if (nearGroupRef.current) {
      nearGroupRef.current.position.set(0, 0, nearDepth);
      nearGroupRef.current.scale.set(
        NEAR_GATE.halfWidth,
        NEAR_GATE.halfHeight,
        1
      );
    }

    if (farGroupRef.current) {
      farGroupRef.current.position.set(0, 0, farDepth);
      farGroupRef.current.scale.set(FAR_GATE.halfWidth, FAR_GATE.halfHeight, 1);
    }
  };

  useLayoutEffect(() => {
    syncBrackets(frameRef.current);
  });

  useFrame(() => {
    syncBrackets(frameRef.current);
  }, STAGE_FRAME_PRIORITY.RIG_TRANSFORMS);

  return (
    <group ref={rootGroupRef} visible={false}>
      {/* 1. Near Sharpness Limit Bracket (D_near) */}
      <group ref={nearGroupRef}>
        <Line
          points={UNIT_PLANE_FRAME}
          color={color}
          lineWidth={1.4}
          dashed
          dashScale={14}
          dashSize={0.18}
          gapSize={0.12}
          transparent
          opacity={0.75}
        />
      </group>

      {/* 2. Far Sharpness Limit Bracket (D_far) */}
      <group ref={farGroupRef}>
        <Line
          points={UNIT_PLANE_FRAME}
          color={color}
          lineWidth={1.4}
          dashed
          dashScale={14}
          dashSize={0.18}
          gapSize={0.12}
          transparent
          opacity={0.75}
        />
      </group>
    </group>
  );
};

export type LineEndpoints6 = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
];

export function haveEndpointsChanged(
  prev: LineEndpoints6 | null,
  next: LineEndpoints6
): boolean {
  if (prev === null) return true;
  return (
    prev[0] !== next[0] ||
    prev[1] !== next[1] ||
    prev[2] !== next[2] ||
    prev[3] !== next[3] ||
    prev[4] !== next[4] ||
    prev[5] !== next[5]
  );
}

export interface StageCameraFocusTetherProps {
  frameRef: React.RefObject<StageFrame>;
  uiFrame: StageFrame;
  visible?: boolean;
  color?: string;
}

/** Reusable last-written tether endpoints (no per-frame allocation). */
interface TetherEndpoints {
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  valid: boolean;
}

export const StageCameraFocusTether: React.FC<StageCameraFocusTetherProps> = ({
  frameRef,
  uiFrame,
  visible = true,
  color = BLUEPRINT_PALETTE.focusTether,
}) => {
  const groupRef = useRef<THREE.Group | null>(null);
  const beaconMeshRef = useRef<THREE.Mesh | null>(null);

  const { lineObject, geo, mat, posAttr, distAttr } = useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    const position = new THREE.BufferAttribute(new Float32Array(6), 3);
    geometry.setAttribute('position', position);
    const lineDistance = new THREE.BufferAttribute(new Float32Array(2), 1);
    geometry.setAttribute('lineDistance', lineDistance);
    const material = new THREE.LineDashedMaterial({
      color,
      dashSize: 0.09,
      gapSize: 0.06,
      linewidth: 1.5,
      transparent: true,
      opacity: 0.85,
    });
    const line = new THREE.Line(geometry, material);
    return {
      lineObject: line,
      geo: geometry,
      mat: material,
      posAttr: position,
      distAttr: lineDistance,
    };
  }, [color]);

  const lastEndpointsRef = useRef<TetherEndpoints>({
    ax: 0,
    ay: 0,
    az: 0,
    bx: 0,
    by: 0,
    bz: 0,
    valid: false,
  });
  const lastSyncedCamRef = useRef<StageFrame['stageCamera'] | null>(null);

  useEffect(() => {
    lastEndpointsRef.current.valid = false;
    return () => {
      geo.dispose();
      mat.dispose();
    };
  }, [geo, mat]);

  const syncFocusTether = (liveFrame: StageFrame | null) => {
    if (!groupRef.current) return;
    if (!visible) {
      groupRef.current.visible = false;
      return;
    }

    resolveGatedStateInto(
      liveFrame?.stageCamera,
      uiFrame.stageCamera,
      lastSyncedCamRef.current,
      (c) => c.shotId,
      CAM_GATE_SLOT
    );
    const cam = CAM_GATE_SLOT.state;
    lastSyncedCamRef.current = cam;
    const dof = cam.dof;
    const focusPt = dof?.focusTargetPoint;

    if (!focusPt || !dof.hasExplicitFocus) {
      groupRef.current.visible = false;
      return;
    }

    const eye = cam.transform.position;
    const lookTarget = cam.transform.target;
    const offAxisDelta = Math.hypot(
      focusPt.x - lookTarget.x,
      focusPt.y - lookTarget.y,
      focusPt.z - lookTarget.z
    );

    if (offAxisDelta < 0.05) {
      groupRef.current.visible = false;
      return;
    }

    groupRef.current.visible = true;

    // Compute optical-axis center on the Focus Plane: E + d_focus * F_hat
    const dx = lookTarget.x - eye.x;
    const dy = lookTarget.y - eye.y;
    const dz = lookTarget.z - eye.z;
    const lookLen = Math.max(1e-6, Math.hypot(dx, dy, dz));
    const scale = dof.focusDistanceM / lookLen;
    const planeCenterX = eye.x + dx * scale;
    const planeCenterY = eye.y + dy * scale;
    const planeCenterZ = eye.z + dz * scale;

    if (beaconMeshRef.current) {
      beaconMeshRef.current.position.set(focusPt.x, focusPt.y, focusPt.z);
    }

    const last = lastEndpointsRef.current;
    const moved =
      !last.valid ||
      last.ax !== planeCenterX ||
      last.ay !== planeCenterY ||
      last.az !== planeCenterZ ||
      last.bx !== focusPt.x ||
      last.by !== focusPt.y ||
      last.bz !== focusPt.z;

    if (moved) {
      const posArray = posAttr.array as Float32Array;
      posArray[0] = planeCenterX;
      posArray[1] = planeCenterY;
      posArray[2] = planeCenterZ;
      posArray[3] = focusPt.x;
      posArray[4] = focusPt.y;
      posArray[5] = focusPt.z;
      posAttr.needsUpdate = true;

      const distArray = distAttr.array as Float32Array;
      distArray[0] = 0;
      distArray[1] = Math.hypot(
        focusPt.x - planeCenterX,
        focusPt.y - planeCenterY,
        focusPt.z - planeCenterZ
      );
      distAttr.needsUpdate = true;

      last.ax = planeCenterX;
      last.ay = planeCenterY;
      last.az = planeCenterZ;
      last.bx = focusPt.x;
      last.by = focusPt.y;
      last.bz = focusPt.z;
      last.valid = true;
    }
  };

  useLayoutEffect(() => {
    syncFocusTether(frameRef.current);
  });

  useFrame(() => {
    syncFocusTether(frameRef.current);
  }, STAGE_FRAME_PRIORITY.RIG_TRANSFORMS);

  return (
    <group ref={groupRef} visible={false}>
      <mesh ref={beaconMeshRef}>
        <sphereGeometry args={[0.048, 16, 16]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.65}
          roughness={0.2}
          metalness={0.8}
        />
      </mesh>
      <primitive object={lineObject} />
    </group>
  );
};
