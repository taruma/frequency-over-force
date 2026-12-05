// Adapted from stageflow/stageplay src/stage/StageCamViewRig.tsx (read-only reference).
/**
 * PerspectiveCamera lock for the Stage Cam monitor.
 *
 * Locks the monitor's own camera to the illustrative Stage Camera's 60fps transform, gated to
 * cut atomically with the committed React UI state. It never evaluates the frame: the diorama
 * canvas owns the single 60fps evaluator and this rig only reads `frameRef`.
 */

import React, { useCallback, useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { StageFrame } from '../core/stage/types';
import {
  resolveGatedStateInto,
  STAGE_FRAME_PRIORITY,
  type GatedStateSlot,
} from './stageSyncGate';

/** Module-scope scratch slot for the boundary-desync gate. */
const STAGE_CAM_SLOT: GatedStateSlot<StageFrame['stageCamera']> = {
  state: null as unknown as StageFrame['stageCamera'],
  isDesynced: false,
};

export interface StageCamViewRigProps {
  frameRef: React.RefObject<StageFrame>;
  uiFrame: StageFrame;
}

export const StageCamViewRig: React.FC<StageCamViewRigProps> = ({ frameRef, uiFrame }) => {
  const camera = useThree((state) => state.camera);
  const lastSyncedCamRef = useRef<StageFrame['stageCamera'] | null>(null);

  const syncCamera = useCallback(
    (liveFrame: StageFrame | null, forceProjectionUpdate = false) => {
      resolveGatedStateInto(
        liveFrame?.stageCamera,
        uiFrame.stageCamera,
        lastSyncedCamRef.current,
        (cam) => cam.shotId,
        STAGE_CAM_SLOT
      );
      const resolved = STAGE_CAM_SLOT.state;
      if (!resolved) return;
      lastSyncedCamRef.current = resolved;

      const { position, target, fovDeg, pose } = resolved.transform;
      const persp = camera as THREE.PerspectiveCamera;
      persp.position.set(position.x, position.y, position.z);
      persp.lookAt(target.x, target.y, target.z);
      if (Math.abs(pose.roll) > 1e-6) {
        persp.rotateZ(pose.roll);
      }
      persp.updateMatrixWorld();

      if (forceProjectionUpdate || Math.abs(persp.fov - fovDeg) > 0.01) {
        persp.fov = fovDeg;
        persp.updateProjectionMatrix();
      }
    },
    [camera, uiFrame.stageCamera]
  );

  // Synchronous pre-paint setup, so the monitor never paints the previous shot's camera.
  useLayoutEffect(() => {
    syncCamera(frameRef.current, true);
  }, [frameRef, syncCamera]);

  useFrame(() => {
    syncCamera(frameRef.current, false);
  }, STAGE_FRAME_PRIORITY.RIG_TRANSFORMS);

  return null;
};
