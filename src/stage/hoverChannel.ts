/**
 * Imperative hover channel for the diorama's pickable objects.
 *
 * Hover changes are discrete pointer events, never per-frame data, so they stay out of
 * React: the pickable objects publish, and the hover ring, the tooltip and the cursor
 * subscribe. Nothing here imports React, three or the DOM.
 */

export interface HoverTarget {
  /** Stable id of the pickable object: an entity id, or the stage camera's own id. */
  id: string;
  /** Name shown in the tooltip. */
  label: string;
  /** What a click on it does, shown under the name. */
  hint: string;
}

export type HoverListener = (target: HoverTarget | null) => void;

let current: HoverTarget | null = null;
const listeners = new Set<HoverListener>();

/** The object under the pointer, or null. Read inside `useFrame` by the hover ring. */
export function getHoverTarget(): HoverTarget | null {
  return current;
}

/**
 * Publishes the hovered object. Re-publishing the same id is ignored, so crossing the
 * parts of one figure never flickers the tooltip or the ring.
 */
export function setHoverTarget(target: HoverTarget | null): void {
  const unchanged =
    current === null ? target === null : target !== null && current.id === target.id;
  if (unchanged) return;
  current = target;
  for (const listener of listeners) listener(current);
}

/** Subscribes to hover changes; returns the unsubscribe function. */
export function subscribeHover(listener: HoverListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
