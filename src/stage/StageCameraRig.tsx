// Adapted from stageflow/stageplay src/stage/StageCameraRig.tsx (read-only reference).
/**
 * Illustrative 3D Stage Camera Rig inside the diorama.
 * Renders:
 *   1. Blueprint camera body + cinema lens barrel
 *   2. Rectangular Cinematic Gate Frustum (16:9 / 2.39:1) matching lens focal length (mm)
 *   3. Luminous Focus Plane Frame + Reticle at the look-at target distance
 *   4. 3D Trajectory Path Curve across the active shot
 *
 * Performance Architecture:
 *   - Camera chassis position and lookAt update imperatively at native 60fps in useFrame.
 *   - Frustum pyramid and rectangular gate frame are normalized unit geometries scaled
 *     imperatively at native 60fps (zero 10Hz React reconciliation jitter).
 *   - Shot boundary cuts are gated to committed uiFrame state for atomic multi-shot transitions.
 *
 * Trimmed from the StageFlow original:
 *   - `StageBillboardLabel` camera badge removed.
 *   - `StageCameraRigMount` (tripod / dolly rail hardware) removed.
 *   - `StageCameraOffsetTether` (target offset beacon) removed.
 */

import React, { useCallback, useEffect, useRef, useMemo, useLayoutEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import type { CameraViewMode, StageFrame } from '../core/stage/types';
import { subscribeHover } from './hoverChannel';
import {
  resolveGatedStateInto,
  STAGE_FRAME_PRIORITY,
  type GatedStateSlot,
} from './stageSyncGate';
import { useEntityPointer } from './useEntityPointer';
import {
  computeGateHalfExtents,
  StageCameraDofBrackets,
  StageCameraFocusTether,
} from './StageCameraFocusRig';

/**
 * Static normalized unit frustum pyramid coordinates (depth Z = 1, bounds [-1, 1]).
 * Scaled imperatively at 60fps by (gate.halfWidth, gate.halfHeight, frustumDepth).
 */
const UNIT_FRUSTUM = {
  rays: [
    [[0, 0, 0], [-1, 1, 1]],
    [[0, 0, 0], [1, 1, 1]],
    [[0, 0, 0], [1, -1, 1]],
    [[0, 0, 0], [-1, -1, 1]],
  ] as Array<Array<[number, number, number]>>,
  sightLine: [
    [0, 0, 0],
    [0, 0, 1],
  ] as Array<[number, number, number]>,
  gateFrame: [
    [-1, 1, 0],
    [1, 1, 0],
    [1, -1, 0],
    [-1, -1, 0],
    [-1, 1, 0],
  ] as Array<[number, number, number]>,
  ruleOfThirdsH1: [
    [-1, 1 / 3, 0],
    [1, 1 / 3, 0],
  ] as Array<[number, number, number]>,
  ruleOfThirdsH2: [
    [-1, -1 / 3, 0],
    [1, -1 / 3, 0],
  ] as Array<[number, number, number]>,
};

/** Scratch gate dimensions (no per-frame allocation). */
interface GateHalfExtents {
  halfWidth: number;
  halfHeight: number;
}

const CONE_GATE: GateHalfExtents = { halfWidth: 0, halfHeight: 0 };
const FOCUS_GATE: GateHalfExtents = { halfWidth: 0, halfHeight: 0 };

/** Hover-channel id of the illustrative camera body. */
const STAGE_CAMERA_HOVER_ID = 'stage-camera';

/** Emissive glow of the camera body at rest and while hovered. */
const CHASSIS_GLOW = { idle: 0.25, hovered: 0.9 } as const;
const LENS_GLOW = { idle: 0.4, hovered: 1 } as const;

/** Module-scope scratch gate slot for the boundary-desync gate. */
const STAGE_CAM_GATE_SLOT: GatedStateSlot<StageFrame['stageCamera']> = {
  state: null as unknown as StageFrame['stageCamera'],
  isDesynced: false,
};

export interface StageCameraRigProps {
  frameRef: React.RefObject<StageFrame>;
  cameraMode: CameraViewMode;
  uiFrame: StageFrame;
  onSelectStageCamera?: () => void;
}

export const StageCameraRig: React.FC<StageCameraRigProps> = ({
  frameRef,
  cameraMode,
  uiFrame,
  onSelectStageCamera,
}) => {
  const rigGroupRef = useRef<THREE.Group | null>(null);
  const rollGroupRef = useRef<THREE.Group | null>(null);
  const trajectoryGroupRef = useRef<THREE.Group | null>(null);
  const frustumGroupRef = useRef<THREE.Group | null>(null);
  const focusPlaneGroupRef = useRef<THREE.Group | null>(null);
  const targetRingRef = useRef<THREE.Mesh | null>(null);
  const chassisMaterialRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const lensMaterialRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const lastSyncedStageCamRef = useRef<StageFrame['stageCamera'] | null>(null);

  const handleSelect = useCallback(() => {
    onSelectStageCamera?.();
  }, [onSelectStageCamera]);
  // Only the camera body is pickable. The frustum rays, the translucent focus plane and the
  // DoF brackets are illustrations that sit between the observer and the cast: making them
  // click targets would swallow every click on a figure standing behind the film gate.
  const bodyPointer = useEntityPointer({
    id: STAGE_CAMERA_HOVER_ID,
    label: 'Stage camera',
    hint: 'Click for Stage POV',
    onSelect: handleSelect,
  });

  useEffect(
    () =>
      subscribeHover((target) => {
        const hovered = target?.id === STAGE_CAMERA_HOVER_ID;
        if (chassisMaterialRef.current) {
          chassisMaterialRef.current.emissiveIntensity = hovered ? CHASSIS_GLOW.hovered : CHASSIS_GLOW.idle;
        }
        if (lensMaterialRef.current) {
          lensMaterialRef.current.emissiveIntensity = hovered ? LENS_GLOW.hovered : LENS_GLOW.idle;
        }
      }),
    [],
  );

  const stageCam = uiFrame.stageCamera;
  const color = stageCam.frustumColor || '#f59e0b';

  const syncFrustumAndFocus = (liveCam: StageFrame['stageCamera']) => {
    const dof = liveCam.dof;
    const focusDepth =
      dof && (dof.hasExplicitFocus || dof.enabled)
        ? dof.focusDistanceM
        : liveCam.frustumDepth;
    const coneDepth = Math.max(liveCam.frustumDepth, focusDepth);

    computeGateHalfExtents(
      liveCam.transform.pose.focalLengthMm,
      coneDepth,
      liveCam.transform.aspectRatio,
      CONE_GATE
    );
    computeGateHalfExtents(
      liveCam.transform.pose.focalLengthMm,
      focusDepth,
      liveCam.transform.aspectRatio,
      FOCUS_GATE
    );

    if (frustumGroupRef.current) {
      frustumGroupRef.current.scale.set(
        CONE_GATE.halfWidth,
        CONE_GATE.halfHeight,
        coneDepth
      );
    }

    if (focusPlaneGroupRef.current) {
      focusPlaneGroupRef.current.position.set(0, 0, focusDepth);
      focusPlaneGroupRef.current.scale.set(
        FOCUS_GATE.halfWidth,
        FOCUS_GATE.halfHeight,
        1
      );
    }

    if (targetRingRef.current) {
      targetRingRef.current.position.set(0, 0, focusDepth);
    }
  };

  // 3D trajectory path points in world space
  const trajectoryLinePoints = useMemo<Array<[number, number, number]>>(() => {
    if (!stageCam.showPath || stageCam.trajectoryPoints.length < 2) {
      return [];
    }
    return stageCam.trajectoryPoints.map((pt) => [pt.x, pt.y, pt.z]);
  }, [stageCam.showPath, stageCam.trajectoryPoints]);

  const applyRigTransform = (cam: StageFrame['stageCamera']) => {
    if (!rigGroupRef.current) return;
    const { transform } = cam;
    rigGroupRef.current.position.set(
      transform.position.x,
      transform.position.y,
      transform.position.z
    );
    rigGroupRef.current.lookAt(
      transform.target.x,
      transform.target.y,
      transform.target.z
    );

    if (rollGroupRef.current) {
      rollGroupRef.current.rotation.z = -transform.pose.roll;
    }

    syncFrustumAndFocus(cam);
  };

  // Synchronous pre-paint setup to initialize transform and frustum scale before first paint
  useLayoutEffect(() => {
    if (!rigGroupRef.current) return;
    resolveGatedStateInto(
      frameRef.current?.stageCamera,
      stageCam,
      lastSyncedStageCamRef.current,
      (cam) => cam.shotId,
      STAGE_CAM_GATE_SLOT
    );
    const resolvedCam = STAGE_CAM_GATE_SLOT.state;
    lastSyncedStageCamRef.current = resolvedCam;
    applyRigTransform(resolvedCam);

    if (trajectoryGroupRef.current) {
      trajectoryGroupRef.current.visible =
        stageCam.showPath && !STAGE_CAM_GATE_SLOT.isDesynced;
    }
  }, [frameRef, stageCam]);

  // Update 3D position, orientation, and frustum scale imperatively at 60fps
  useFrame(() => {
    const liveFrame = frameRef.current;
    if (!liveFrame || !rigGroupRef.current) return;

    // Gated Cut: hold the last rendered 60fps Stage Camera transform while awaiting
    // React's flush of the new shot (~16ms), avoiding stale uiFrame backward rewinds.
    resolveGatedStateInto(
      liveFrame.stageCamera,
      stageCam,
      lastSyncedStageCamRef.current,
      (cam) => cam.shotId,
      STAGE_CAM_GATE_SLOT
    );
    const resolvedCam = STAGE_CAM_GATE_SLOT.state;
    lastSyncedStageCamRef.current = resolvedCam;
    applyRigTransform(resolvedCam);

    // Suppress trajectory path ghosting during the 1-frame async transition between shots
    if (trajectoryGroupRef.current) {
      trajectoryGroupRef.current.visible =
        stageCam.showPath && !STAGE_CAM_GATE_SLOT.isDesynced;
    }
  }, STAGE_FRAME_PRIORITY.RIG_TRANSFORMS);

  // Hide the 3D camera body mesh when viewing directly through Stage Camera POV
  const isBodyVisible = cameraMode !== 'stage-pov';

  return (
    <group>
      {/* 1. World-Space 3D Trajectory Curve for Moving Shots */}
      {isBodyVisible && trajectoryLinePoints.length >= 2 && (
        <group ref={trajectoryGroupRef}>
          <Line
            points={trajectoryLinePoints}
            color={color}
            lineWidth={2}
            dashed
            dashScale={8}
            dashSize={0.35}
            gapSize={0.2}
            transparent
            opacity={0.75}
          />
          {/* Start & End Waypoint Beacons along the camera track */}
          <mesh position={trajectoryLinePoints[0]}>
            <sphereGeometry args={[0.055, 16, 16]} />
            <meshBasicMaterial color={color} />
          </mesh>
          <mesh
            position={trajectoryLinePoints[trajectoryLinePoints.length - 1]}
          >
            <octahedronGeometry args={[0.075, 0]} />
            <meshBasicMaterial color={color} />
          </mesh>
        </group>
      )}

      {/* 2. World-Space 3D Focus Target Tether (when focusing on off-axis entity) */}
      <StageCameraFocusTether
        frameRef={frameRef}
        uiFrame={uiFrame}
        visible={isBodyVisible}
      />

      {/* 3. 60fps Animated Stage Camera Rig Group */}
      <group ref={rigGroupRef}>
        {/* Rolled Group containing Camera Chassis, Barrel, and Frustum Gate */}
        <group ref={rollGroupRef}>
          {isBodyVisible && (
            <group {...bodyPointer}>
              {/* Invisible pick volume: the body is only a few pixels wide from the back of the room. */}
              <mesh visible={false} position={[0, 0.02, -0.08]}>
                <boxGeometry args={[0.5, 0.46, 0.62]} />
                <meshBasicMaterial />
              </mesh>

              {/* Camera Body Chassis */}
              <mesh position={[0, 0, -0.14]}>
                <boxGeometry args={[0.24, 0.22, 0.28]} />
                <meshStandardMaterial
                  ref={chassisMaterialRef}
                  color="#0f172a"
                  emissive={color}
                  emissiveIntensity={CHASSIS_GLOW.idle}
                  roughness={0.3}
                  metalness={0.7}
                />
              </mesh>

              {/* Cinema Lens Barrel & Matte Box at Nodal Point (0,0,0) */}
              <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.04]}>
                <cylinderGeometry args={[0.075, 0.085, 0.12, 20]} />
                <meshStandardMaterial
                  ref={lensMaterialRef}
                  color="#1e293b"
                  emissive={color}
                  emissiveIntensity={LENS_GLOW.idle}
                />
              </mesh>

              {/* Top Carry Handle */}
              <mesh position={[0, 0.15, -0.14]}>
                <boxGeometry args={[0.05, 0.06, 0.2]} />
                <meshBasicMaterial color={color} transparent opacity={0.85} />
              </mesh>
            </group>
          )}

          {/* 3. Rectangular Cinematic Gate Frustum & Sight-Line (Scaled at 60fps in useFrame) */}
          {isBodyVisible && (
            <group>
              {/* Normalized Unit Frustum Pyramid Rays */}
              <group ref={frustumGroupRef}>
                {/* Central Optical Axis Sight-Line */}
                <Line
                  points={UNIT_FRUSTUM.sightLine}
                  color={color}
                  lineWidth={1.2}
                  dashed
                  dashScale={12}
                  dashSize={0.25}
                  gapSize={0.2}
                  transparent
                  opacity={0.65}
                />

                {/* 4 Corner Frustum Pyramid Edge Rays */}
                {UNIT_FRUSTUM.rays.map((ray, idx) => (
                  <Line
                    key={idx}
                    points={ray}
                    color={color}
                    lineWidth={1.3}
                    transparent
                    opacity={0.55}
                  />
                ))}
              </group>

              {/* Sliding Rectangular Focus Plane Frame at z = focusDepth */}
              <group ref={focusPlaneGroupRef}>
                {/* Rectangular Film Gate Frame */}
                <Line
                  points={UNIT_FRUSTUM.gateFrame}
                  color={color}
                  lineWidth={2.0}
                  transparent
                  opacity={0.9}
                />

                {/* Subtle Rule-of-Thirds Horizon Guides */}
                <Line
                  points={UNIT_FRUSTUM.ruleOfThirdsH1}
                  color={color}
                  lineWidth={0.7}
                  transparent
                  opacity={0.2}
                />
                <Line
                  points={UNIT_FRUSTUM.ruleOfThirdsH2}
                  color={color}
                  lineWidth={0.7}
                  transparent
                  opacity={0.2}
                />

                {/* Translucent Focus Plane Glass Fill */}
                <mesh position={[0, 0, 0]}>
                  <planeGeometry args={[2, 2]} />
                  <meshBasicMaterial
                    color={color}
                    transparent
                    opacity={0.05}
                    side={THREE.DoubleSide}
                    depthWrite={false}
                  />
                </mesh>
              </group>

              {/* Near & Far Depth-of-Field Sharpness Limit Brackets */}
              <StageCameraDofBrackets frameRef={frameRef} uiFrame={uiFrame} />

              {/* Focus Target Center Crosshair Ring (kept at 1:1 circular aspect ratio) */}
              <mesh
                ref={targetRingRef}
                position={[0, 0, stageCam.frustumDepth]}
              >
                <ringGeometry args={[0.06, 0.085, 24]} />
                <meshBasicMaterial
                  color={color}
                  transparent
                  opacity={0.85}
                  side={THREE.DoubleSide}
                />
              </mesh>
            </group>
          )}
        </group>
      </group>
    </group>
  );
};
