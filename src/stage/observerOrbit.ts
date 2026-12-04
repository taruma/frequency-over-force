/**
 * When the observer camera can be moved by hand.
 *
 * Pure module: no React, DOM or three imports, so the rule is unit-testable and
 * shared by the camera rig, the canvas cursor and the persistent reset control.
 */

import type { CameraViewMode } from '../core/stage/types';

/**
 * Free Orbit always lets the user move the view, Scripted only while paused, and
 * Stage POV never: there the camera is locked to the film's own camera.
 */
export function isObserverOrbitEnabled(cameraMode: CameraViewMode, isPlaying: boolean): boolean {
  return cameraMode === 'free' || (cameraMode === 'scripted' && !isPlaying);
}
