import { useCallback, useEffect, useMemo } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { getHoverTarget, setHoverTarget } from './hoverChannel';
import { isClickGesture } from './pointerInteractions';

/** What the tooltip says a click and a double-click on a score entity do. */
export const ENTITY_HOVER_HINT = 'Click to select · double-click to focus';

export interface EntityPointerOptions {
  /** Stable id of the pickable object; also its id on the hover channel. */
  id: string;
  /** Name shown in the tooltip. */
  label: string;
  /** What a click does, shown under the name. */
  hint: string;
  /**
   * False for objects the pointer must pass through, such as set dressing the blocking
   * and the shots never use. React Three Fiber only raycasts objects that carry handlers,
   * so an object without them is invisible to the pointer.
   */
  enabled?: boolean;
  onSelect?: () => void;
  /** Omitted for objects that cannot be framed, such as the stage camera. */
  onFocus?: () => void;
}

/** Every handler is optional: an object the pointer passes through carries none. */
export type EntityPointerHandlers = Partial<{
  onClick: (event: ThreeEvent<MouseEvent>) => void;
  onDoubleClick: (event: ThreeEvent<MouseEvent>) => void;
  onPointerOver: (event: ThreeEvent<PointerEvent>) => void;
  onPointerOut: () => void;
}>;

/** Shared empty result for objects that are not pickable. */
const NO_HANDLERS: EntityPointerHandlers = {};

/**
 * Pointer behaviour every pickable object in the diorama shares: the nearest object owns
 * the press, only a real click selects (never an orbit drag that ends on the object),
 * and hovering publishes the object on the imperative hover channel.
 */
export function useEntityPointer({
  id,
  label,
  hint,
  enabled = true,
  onSelect,
  onFocus,
}: EntityPointerOptions): EntityPointerHandlers {
  const handleSelect = useCallback(() => {
    onSelect?.();
  }, [onSelect]);
  const handleFocus = useCallback(() => {
    onFocus?.();
  }, [onFocus]);

  useEffect(() => {
    // A hovered object that stops being pickable must not keep its tooltip or marker.
    if (!enabled && getHoverTarget()?.id === id) setHoverTarget(null);
  }, [enabled, id]);

  return useMemo(() => {
    if (!enabled) return NO_HANDLERS;
    const target = { id, label, hint };
    const handlers: EntityPointerHandlers = {
      onClick: (event) => {
        // The nearest pickable object owns the press, so nothing behind it is selected too.
        event.stopPropagation();
        if (isClickGesture(event.delta)) handleSelect();
      },
      onPointerOver: (event) => {
        // Only the nearest object under the pointer is hovered.
        event.stopPropagation();
        setHoverTarget(target);
      },
      onPointerOut: () => {
        if (getHoverTarget()?.id === id) setHoverTarget(null);
      },
    };
    if (onFocus) {
      handlers.onDoubleClick = (event) => {
        event.stopPropagation();
        if (isClickGesture(event.delta)) handleFocus();
      };
    }
    return handlers;
  }, [id, label, hint, enabled, onFocus, handleSelect, handleFocus]);
}
