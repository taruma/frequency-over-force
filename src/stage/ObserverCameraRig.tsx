// Adapted from stageflow/stageplay src/stage/ObserverCameraRig.tsx (read-only reference).
/**
 * Manages the main Three.js PerspectiveCamera and OrbitControls.
 * Implements:
 *   1. Instant Cut (0ms transition) between 'scripted', 'free', and 'stage-pov'.
 *   2. Scripted lock during playback -> Free Orbit handover on pause -> Instant update on scrub.
 *   3. Gated atomic cut synchronization across React UI state updates.
 *
 * Trimmed from the StageFlow original:
 *   - `cameraPresets` (Top / Iso / Front / Side / Reset) removed.
 *   - `sceneResetSeq` score-reset trigger removed (single-film project).
 *   - Hot path writes its decision into module-scope scratch objects so the 60fps
 *     callback never allocates.
 */

import React, { useCallback, useLayoutEffect, useRef, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import type {
  CameraTransform3D,
  CameraViewMode,
  SphericalPose,
  StageFrame,
} from '../core/stage/types';
import {
  cartesianToSpherical,
  computeFloorClampedMaxPolarAngle,
  MAX_SAFE_POLAR_ANGLE_RAD,
  MIN_FLOOR_CLEARANCE_M,
} from '../core/stage/sphericalMath';
import {
  DEFAULT_OBSERVER_POSE,
  DEFAULT_ASPECT_RATIO,
  RAD_TO_DEG,
  VIEWFINDER_GATE_SCALE,
} from '../core/stage/constants';
import { computeAdaptiveDioramaFovDeg } from '../core/stage/opticsMath';
import { isObserverOrbitEnabled } from './observerOrbit';
import {
  resolveGatedStateInto,
  STAGE_FRAME_PRIORITY,
  type GatedStateSlot,
} from './stageSyncGate';

export interface ObserverCameraRigProps {
  cameraMode: CameraViewMode;
  isPlaying: boolean;
  frameRef: React.RefObject<StageFrame>;
  uiFrame?: StageFrame;
  lastManualSeekIdRef: React.RefObject<number>;
  onFreeOrbitPoseChange: (pose: SphericalPose, immediate?: boolean) => void;
  /** Phase 4: frame a selected entity in free orbit. */
  focusRequest?: { entityId: string; seq: number } | null;
  /** The one fixed view the reset control returns to, whatever the playhead is doing. */
  resetTransform: CameraTransform3D;
  /** Reset view: a new `seq` snaps the observer back to `resetTransform`. */
  resetRequest?: { seq: number } | null;
}

export interface ObserverCameraUpdateInput {
  cameraMode: CameraViewMode;
  isPlaying: boolean;
  modeChanged: boolean;
  seekOccurred: boolean;
  justStartedPlaying: boolean;
  sizeChanged: boolean;
  resetOccurred: boolean;
  frame: StageFrame;
  uiFrame?: StageFrame;
  lastSyncedStageCam: StageFrame['stageCamera'] | null;
  lastSyncedObserverCam: StageFrame['observerCamera'] | null;
}

export type ObserverCameraUpdateAction =
  | {
      kind: 'apply';
      applyMode: CameraViewMode;
      transform: CameraTransform3D;
      nextLastSyncedStageCam: StageFrame['stageCamera'] | null;
      nextLastSyncedObserverCam: StageFrame['observerCamera'] | null;
    }
  | {
      kind: 'clamp-orbit';
    };

/** Allocation-free decision record written in place by the 60fps hot path. */
export interface ObserverCameraDecision {
  kind: 'apply' | 'clamp-orbit';
  applyMode: CameraViewMode;
  transform: CameraTransform3D | null;
  nextLastSyncedStageCam: StageFrame['stageCamera'] | null;
  nextLastSyncedObserverCam: StageFrame['observerCamera'] | null;
}

/** Module-scope scratch direction for entity framing (never re-allocated). */
const FOCUS_SCRATCH_DIR = new THREE.Vector3();

const STAGE_CAM_SLOT: GatedStateSlot<StageFrame['stageCamera']> = {
  state: null as unknown as StageFrame['stageCamera'],
  isDesynced: false,
};
const OBSERVER_CAM_SLOT: GatedStateSlot<StageFrame['observerCamera']> = {
  state: null as unknown as StageFrame['observerCamera'],
  isDesynced: false,
};

/** Module-scope scratch input + decision (reused every frame, never re-allocated). */
const SCRATCH_INPUT: ObserverCameraUpdateInput = {
  cameraMode: 'scripted',
  isPlaying: false,
  modeChanged: false,
  seekOccurred: false,
  justStartedPlaying: false,
  sizeChanged: false,
  resetOccurred: false,
  frame: null as unknown as StageFrame,
  uiFrame: undefined,
  lastSyncedStageCam: null,
  lastSyncedObserverCam: null,
};
const SCRATCH_DECISION: ObserverCameraDecision = {
  kind: 'apply',
  applyMode: 'scripted',
  transform: null,
  nextLastSyncedStageCam: null,
  nextLastSyncedObserverCam: null,
};

/**
 * Allocation-free mirror of core `computeViewfinderCanvasFovDeg`
 * (src/core/stage/opticsMath.ts): the core version allocates a fresh gate size
 * object per call, which the 60fps hot path must not do.
 */
function computeStagePovCanvasFovDeg(
  gateFovDeg: number,
  canvasWidth: number,
  canvasHeight: number,
  gateAspect: number
): number {
  const safeGateFov = Math.max(1, Math.min(160, gateFovDeg));
  const safeW = Math.max(1, canvasWidth);
  const safeH = Math.max(1, canvasHeight);
  const safeAspect = gateAspect > 0.1 ? gateAspect : DEFAULT_ASPECT_RATIO;
  const availW = safeW * VIEWFINDER_GATE_SCALE;
  const availH = safeH * VIEWFINDER_GATE_SCALE;
  const gateHeight = availW / availH > safeAspect ? availH : availW / safeAspect;
  const heightRatio = safeH / Math.max(1, gateHeight);
  const halfGateFovRad = (safeGateFov * 0.5) / RAD_TO_DEG;
  const canvasFovRad = 2 * Math.atan(heightRatio * Math.tan(halfGateFovRad));
  return Math.max(1, Math.min(165, canvasFovRad * RAD_TO_DEG));
}

/**
 * Pure frame decision resolver for ObserverCameraRig.
 * Ensures explicit score resets snap directly to the new score's frame-0
 * observer pose without being gated by stale pre-reset uiFrame shot IDs.
 */
export function resolveObserverCameraUpdateInto(
  input: ObserverCameraUpdateInput,
  out: ObserverCameraDecision
): void {
  if (input.resetOccurred) {
    out.kind = 'apply';
    out.applyMode = 'scripted';
    out.transform = input.frame.observerCamera.transform;
    out.nextLastSyncedStageCam = null;
    out.nextLastSyncedObserverCam = input.frame.observerCamera;
    return;
  }

  if (input.cameraMode === 'stage-pov') {
    let resolvedStageCam = input.frame.stageCamera;
    if (input.uiFrame) {
      resolveGatedStateInto(
        input.frame.stageCamera,
        input.uiFrame.stageCamera,
        input.lastSyncedStageCam,
        (cam) => cam.shotId,
        STAGE_CAM_SLOT
      );
      resolvedStageCam = STAGE_CAM_SLOT.state;
    }
    out.kind = 'apply';
    out.applyMode = 'stage-pov';
    out.transform = resolvedStageCam.transform;
    out.nextLastSyncedStageCam = resolvedStageCam;
    out.nextLastSyncedObserverCam = input.lastSyncedObserverCam;
    return;
  }

  if (
    input.cameraMode === 'scripted' &&
    (input.isPlaying ||
      input.modeChanged ||
      input.seekOccurred ||
      input.justStartedPlaying ||
      input.sizeChanged)
  ) {
    let resolvedObserverCam = input.frame.observerCamera;
    if (input.uiFrame) {
      resolveGatedStateInto(
        input.frame.observerCamera,
        input.uiFrame.observerCamera,
        input.lastSyncedObserverCam,
        (cam) => cam.shotId,
        OBSERVER_CAM_SLOT
      );
      resolvedObserverCam = OBSERVER_CAM_SLOT.state;
    }
    out.kind = 'apply';
    out.applyMode = 'scripted';
    out.transform = resolvedObserverCam.transform;
    out.nextLastSyncedStageCam = input.lastSyncedStageCam;
    out.nextLastSyncedObserverCam = resolvedObserverCam;
    return;
  }

  out.kind = 'clamp-orbit';
}

/**
 * Allocating wrapper around {@link resolveObserverCameraUpdateInto}, kept for
 * pure/unit-test usage outside the 60fps hot path.
 */
export function resolveObserverCameraUpdate(
  input: ObserverCameraUpdateInput
): ObserverCameraUpdateAction {
  resolveObserverCameraUpdateInto(input, SCRATCH_DECISION);
  if (SCRATCH_DECISION.kind === 'clamp-orbit') {
    return { kind: 'clamp-orbit' };
  }
  return {
    kind: 'apply',
    applyMode: SCRATCH_DECISION.applyMode,
    transform: SCRATCH_DECISION.transform as CameraTransform3D,
    nextLastSyncedStageCam: SCRATCH_DECISION.nextLastSyncedStageCam,
    nextLastSyncedObserverCam: SCRATCH_DECISION.nextLastSyncedObserverCam,
  };
}

export const ObserverCameraRig: React.FC<ObserverCameraRigProps> = ({
  cameraMode,
  isPlaying,
  frameRef,
  uiFrame,
  lastManualSeekIdRef,
  onFreeOrbitPoseChange,
  focusRequest,
  resetTransform,
  resetRequest,
}) => {
  const { camera, size, invalidate } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const lastHandledSeekIdRef = useRef<number>(lastManualSeekIdRef.current);
  const lastModeRef = useRef<CameraViewMode>(cameraMode);
  const wasPlayingRef = useRef<boolean>(isPlaying);
  const lastSyncedStageCamRef = useRef<StageFrame['stageCamera'] | null>(null);
  const lastSyncedObserverCamRef = useRef<StageFrame['observerCamera'] | null>(
    null
  );
  const isFlushingDampingRef = useRef<boolean>(false);
  const lastSizeRef = useRef<{ width: number; height: number }>({
    width: size.width,
    height: size.height,
  });
  // Preserve the un-adapted optical focal length because persp.fov is widened
  // by the adaptive diorama FOV on narrow panes.
  const initialPose =
    cameraMode === 'stage-pov'
      ? (uiFrame ?? frameRef.current)?.stageCamera.transform.pose
      : (uiFrame ?? frameRef.current)?.observerCamera.transform.pose;
  const lastAppliedFocalLengthMmRef = useRef<number>(
    initialPose?.focalLengthMm ?? DEFAULT_OBSERVER_POSE.focalLengthMm
  );

  // OrbitControls is enabled in 'free' mode or in 'scripted' mode while paused
  const isOrbitEnabled = isObserverOrbitEnabled(cameraMode, isPlaying);

  // Helper to apply a CameraTransform3D directly to Three.js PerspectiveCamera + OrbitControls
  const applyTransformImperatively = useCallback(
    (transform: CameraTransform3D, mode: CameraViewMode, flushDamping = false) => {
      lastAppliedFocalLengthMmRef.current = transform.pose.focalLengthMm;
      const persp = camera as THREE.PerspectiveCamera;

      // Clear residual OrbitControls damping delta only on discrete transitions (not every continuous frame)
      if (flushDamping && controlsRef.current && controlsRef.current.enableDamping) {
        isFlushingDampingRef.current = true;
        controlsRef.current.enableDamping = false;
        controlsRef.current.update();
        controlsRef.current.enableDamping = true;
        isFlushingDampingRef.current = false;
      }

      persp.position.set(
        transform.position.x,
        transform.position.y,
        transform.position.z
      );

      // In Stage Cam POV, compensate canvas vertical FOV for the contained film gate.
      // In Scripted / Free diorama modes, adapt vertical FOV so horizontal stage coverage
      // matches 16:9 baseline framing across narrow split workspace layouts (Approach A).
      const targetFovDeg =
        mode === 'stage-pov'
          ? computeStagePovCanvasFovDeg(
              transform.fovDeg,
              size.width,
              size.height,
              transform.aspectRatio
            )
          : computeAdaptiveDioramaFovDeg(
              transform.fovDeg,
              size.width,
              size.height,
              transform.aspectRatio
            );

      if (Math.abs(persp.fov - targetFovDeg) > 0.05) {
        persp.fov = targetFovDeg;
        persp.updateProjectionMatrix();
      }
      if (controlsRef.current) {
        controlsRef.current.target.set(
          transform.target.x,
          transform.target.y,
          transform.target.z
        );
        if (flushDamping) {
          const dist = persp.position.distanceTo(controlsRef.current.target);
          controlsRef.current.maxPolarAngle = computeFloorClampedMaxPolarAngle(
            transform.target.y,
            dist,
            MIN_FLOOR_CLEARANCE_M,
            MAX_SAFE_POLAR_ANGLE_RAD
          );
          controlsRef.current.update();
        } else {
          persp.lookAt(
            transform.target.x,
            transform.target.y,
            transform.target.z
          );
        }
      } else {
        persp.lookAt(
          transform.target.x,
          transform.target.y,
          transform.target.z
        );
      }
      if (Math.abs(transform.pose.roll) > 1e-6) {
        persp.rotateZ(transform.pose.roll);
      }
      persp.updateMatrixWorld();
    },
    [camera, size.height, size.width],
  );

  const handleControlsChange = (immediate = false) => {
    if (isFlushingDampingRef.current || !isOrbitEnabled || !controlsRef.current) {
      return;
    }
    const persp = camera as THREE.PerspectiveCamera;
    const tgt = controlsRef.current.target;

    // Guard target and camera from sinking into the underground void
    if (tgt.y < MIN_FLOOR_CLEARANCE_M) {
      tgt.y = MIN_FLOOR_CLEARANCE_M;
    }
    if (persp.position.y < MIN_FLOOR_CLEARANCE_M) {
      persp.position.y = MIN_FLOOR_CLEARANCE_M;
      persp.updateMatrixWorld();
    }

    const dist = persp.position.distanceTo(tgt);
    controlsRef.current.maxPolarAngle = computeFloorClampedMaxPolarAngle(
      tgt.y,
      dist,
      MIN_FLOOR_CLEARANCE_M,
      MAX_SAFE_POLAR_ANGLE_RAD
    );

    const focalMm =
      lastAppliedFocalLengthMmRef.current ??
      frameRef.current?.observerCamera.transform.pose.focalLengthMm ??
      DEFAULT_OBSERVER_POSE.focalLengthMm;
    const livePose = cartesianToSpherical(
      { x: persp.position.x, y: persp.position.y, z: persp.position.z },
      { x: tgt.x, y: tgt.y, z: tgt.z },
      focalMm
    );
    onFreeOrbitPoseChange(livePose, immediate);

    // Demand-mode wake: an explicit orbit interaction must redraw the canvas.
    invalidate();
  };

  // Phase 4: frame a selected entity — re-target and re-distance, keep view direction.
  const lastFocusSeqRef = useRef(0);
  useEffect(() => {
    if (!focusRequest || focusRequest.seq === lastFocusSeqRef.current) return;
    lastFocusSeqRef.current = focusRequest.seq;
    const controls = controlsRef.current;
    const state = frameRef.current?.entitiesById.get(focusRequest.entityId);
    if (!controls || !state) return;

    const height = state.size?.y ?? state.def.height ?? 1;
    const width = state.size?.x ?? state.def.width ?? 0.5;
    const depth = state.size?.z ?? state.def.depth ?? 0.5;
    const desiredDistance = Math.max(2.5, Math.max(height, width, depth) * 3.2);

    const dir = FOCUS_SCRATCH_DIR;
    dir.copy(camera.position).sub(controls.target);
    if (dir.lengthSq() < 1e-6) dir.set(0.4, 0.5, 0.75);
    dir.normalize();

    controls.target.set(
      state.position.x,
      state.position.y + height * 0.5,
      state.position.z,
    );
    camera.position.copy(controls.target).addScaledVector(dir, desiredDistance);
    controls.update();
    invalidate();
  }, [focusRequest, frameRef, camera, invalidate]);

  // Reset view: cut straight to the fixed front view. The control switches to Free Orbit
  // first, and this runs before paint so no frame shows the previous mode's camera.
  const lastResetSeqRef = useRef(0);
  useLayoutEffect(() => {
    if (!resetRequest || resetRequest.seq === lastResetSeqRef.current) return;
    lastResetSeqRef.current = resetRequest.seq;
    applyTransformImperatively(resetTransform, cameraMode, true);
    onFreeOrbitPoseChange(resetTransform.pose, true);
    invalidate();
  }, [
    resetRequest,
    cameraMode,
    resetTransform,
    onFreeOrbitPoseChange,
    invalidate,
    applyTransformImperatively,
  ]);

  // Apply initial camera pose on mount — unless a reset request already placed the camera
  // before paint (the app opens on the reset view), which this must not overwrite.
  useEffect(() => {
    if (lastResetSeqRef.current > 0) return;
    const initialFrame = uiFrame ?? frameRef.current;
    if (!initialFrame) return;
    const targetTransform =
      cameraMode === 'stage-pov'
        ? initialFrame.stageCamera.transform
        : initialFrame.observerCamera.transform;
    applyTransformImperatively(targetTransform, cameraMode, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFrame(() => {
    const frame = frameRef.current;
    if (!frame) return;

    const modeChanged = lastModeRef.current !== cameraMode;
    lastModeRef.current = cameraMode;

    const seekOccurred =
      lastManualSeekIdRef.current !== lastHandledSeekIdRef.current;
    lastHandledSeekIdRef.current = lastManualSeekIdRef.current;

    const justStartedPlaying = !wasPlayingRef.current && isPlaying;
    wasPlayingRef.current = isPlaying;

    const sizeChanged =
      size.width !== lastSizeRef.current.width ||
      size.height !== lastSizeRef.current.height;
    lastSizeRef.current.width = size.width;
    lastSizeRef.current.height = size.height;

    // 1. STAGE CAMERA POV / SCRIPTED OBSERVER
    SCRATCH_INPUT.cameraMode = cameraMode;
    SCRATCH_INPUT.isPlaying = isPlaying;
    SCRATCH_INPUT.modeChanged = modeChanged;
    SCRATCH_INPUT.seekOccurred = seekOccurred;
    SCRATCH_INPUT.justStartedPlaying = justStartedPlaying;
    SCRATCH_INPUT.sizeChanged = sizeChanged;
    SCRATCH_INPUT.resetOccurred = false;
    SCRATCH_INPUT.frame = frame;
    SCRATCH_INPUT.uiFrame = uiFrame;
    SCRATCH_INPUT.lastSyncedStageCam = lastSyncedStageCamRef.current;
    SCRATCH_INPUT.lastSyncedObserverCam = lastSyncedObserverCamRef.current;

    resolveObserverCameraUpdateInto(SCRATCH_INPUT, SCRATCH_DECISION);

    if (SCRATCH_DECISION.kind === 'apply') {
      lastSyncedStageCamRef.current = SCRATCH_DECISION.nextLastSyncedStageCam;
      lastSyncedObserverCamRef.current = SCRATCH_DECISION.nextLastSyncedObserverCam;
      const shouldFlushDamping =
        modeChanged || seekOccurred || justStartedPlaying || sizeChanged;
      const decisionTransform = SCRATCH_DECISION.transform;
      if (decisionTransform) {
        applyTransformImperatively(
          decisionTransform,
          SCRATCH_DECISION.applyMode,
          shouldFlushDamping
        );
      }
      return;
    }

    // 2. FREE ORBIT MODE / PAUSED SCRIPTED MODE:
    // Update dynamic floor clearance and enforce ground safety clamp
    if (isOrbitEnabled && controlsRef.current) {
      const controls = controlsRef.current;
      const dist = camera.position.distanceTo(controls.target);
      controls.maxPolarAngle = computeFloorClampedMaxPolarAngle(
        controls.target.y,
        dist,
        MIN_FLOOR_CLEARANCE_M,
        MAX_SAFE_POLAR_ANGLE_RAD
      );

      // Hardware floor clearance clamp: ensure camera position never drops below MIN_FLOOR_CLEARANCE_M
      if (camera.position.y < MIN_FLOOR_CLEARANCE_M) {
        camera.position.y = MIN_FLOOR_CLEARANCE_M;
        camera.updateMatrixWorld();
      }

      // Prevent panning target into the underground void
      if (controls.target.y < MIN_FLOOR_CLEARANCE_M) {
        controls.target.y = MIN_FLOOR_CLEARANCE_M;
      }
    }
  }, STAGE_FRAME_PRIORITY.RIG_TRANSFORMS);

  return (
    <OrbitControls
      ref={controlsRef}
      enabled={isOrbitEnabled}
      enableDamping
      dampingFactor={0.08}
      minDistance={0.5}
      maxDistance={100}
      maxPolarAngle={MAX_SAFE_POLAR_ANGLE_RAD}
      onChange={() => handleControlsChange(false)}
    />
  );
};
