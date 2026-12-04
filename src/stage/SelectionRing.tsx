import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import type { StageFrame } from '../core/stage/types';
import { STAGE_FRAME_PRIORITY } from './stageSyncGate';
import { getDioramaThemeColors } from './dioramaTheme';

/** Resolved once at module scope: the ring colour never changes at runtime. */
const SELECTION_RING_COLOR = getDioramaThemeColors().selectionRing;

export interface SelectionRingProps {
  frameRef: React.RefObject<StageFrame>;
  entityId: string | null;
}

/**
 * Theme-coloured ground ring that follows the selected entity's live position.
 *
 * Reads `frameRef.current` inside `useFrame` and mutates the group transform
 * directly: no React state, no per-frame allocation.
 */
export const SelectionRing: React.FC<SelectionRingProps> = ({ frameRef, entityId }) => {
  const groupRef = useRef<Group | null>(null);

  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;
    if (!entityId) {
      group.visible = false;
      return;
    }
    const state = frameRef.current.entitiesById.get(entityId);
    if (!state) {
      group.visible = false;
      return;
    }
    group.visible = true;
    group.position.set(state.position.x, state.position.y + 0.02, state.position.z);
    const width = state.size?.x ?? state.def.width ?? 0.5;
    const depth = state.size?.z ?? state.def.depth ?? 0.5;
    const radius = Math.max(width, depth) * 0.75 + 0.25;
    group.scale.set(radius, 1, radius);
  }, STAGE_FRAME_PRIORITY.RIG_TRANSFORMS);

  return (
    <group ref={groupRef} visible={false}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.86, 1, 48]} />
        <meshBasicMaterial color={SELECTION_RING_COLOR} transparent opacity={0.95} depthWrite={false} />
      </mesh>
    </group>
  );
};
