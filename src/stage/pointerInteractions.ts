/**
 * Pointer rules shared by every pickable object in the diorama.
 *
 * Pure module: no React, three or DOM imports, so the rules are unit-testable.
 */

/**
 * Pointer travel, in CSS pixels, that still counts as a click. React Three Fiber reports
 * the distance between the press and the release of a click as `event.delta`; anything
 * beyond this slop was an orbit drag that happened to start and end on the same object.
 */
export const CLICK_SLOP_PX = 5;

/** True when a press-and-release was a click rather than a drag. */
export function isClickGesture(delta: number): boolean {
  return Number.isFinite(delta) && delta <= CLICK_SLOP_PX;
}
