import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group, MeshStandardMaterial } from 'three';
import type { EvaluatedEntityState, StageFrame } from '../../core/stage/types';
import { ENTITY_HOVER_HINT, useEntityPointer } from '../useEntityPointer';
import {
  resolveGatedStateInto,
  STAGE_FRAME_PRIORITY,
  type GatedStateSlot,
} from '../stageSyncGate';
import { getTexturedStageTextures } from './proceduralTextures';
import {
  createTexturedMaterials,
  disposeTexturedMaterials,
  HIGHLIGHT_EMISSIVE,
  HIGHLIGHT_EMISSIVE_INTENSITY,
  HIGHLIGHTABLE_MATERIAL_KEYS,
} from './texturedMaterials';
import { buildTexturedPropParts } from './texturedPropParts';

/**
 * Module-scope scratch slot for the allocation-free boundary gate, mirroring
 * DirectionalMannequin so a prop never rewinds to a stale React snapshot.
 */
const ENTITY_GATE_SLOT: GatedStateSlot<EvaluatedEntityState> = {
  state: null as unknown as EvaluatedEntityState,
  isDesynced: false,
};

export interface TexturedEntityProps {
  entityId: string;
  initialState: EvaluatedEntityState;
  frameRef: React.RefObject<StageFrame>;
  uiFrame?: StageFrame;
  onSelect?: (entityId: string) => void;
  /** Double-click: frame this prop in free orbit. */
  onFocus?: (entityId: string) => void;
  /** False when the pointer must pass through this prop instead of picking it. */
  pickable?: boolean;
}

/**
 * Textured counterpart of DirectionalMannequin for score props.
 *
 * It keeps the same contract as the blueprint renderer: the entity id stays
 * clickable, and position, facing, tilt, pivot and visibility are applied
 * imperatively from the 60fps frame ref with no React state and no per-frame
 * allocation. Geometry is authored at the entity's real size, so the live size
 * only ever scales it when the score animates that size.
 */
const TexturedEntityComponent: React.FC<TexturedEntityProps> = ({
  entityId,
  initialState,
  frameRef,
  uiFrame,
  onSelect,
  onFocus,
  pickable = true,
}) => {
  const groupRef = useRef<Group | null>(null);
  const tiltGroupRef = useRef<Group | null>(null);
  const pivotOffsetRef = useRef<Group | null>(null);
  const scaleGroupRef = useRef<Group | null>(null);
  const lastSyncedEntityRef = useRef<EvaluatedEntityState | null>(null);
  const { def, highlighted } = initialState;
  const handleSelect = useCallback(() => {
    onSelect?.(entityId);
  }, [onSelect, entityId]);
  const handleFocus = useCallback(() => {
    onFocus?.(entityId);
  }, [onFocus, entityId]);
  const pointerHandlers = useEntityPointer({
    id: entityId,
    label: def.label,
    hint: ENTITY_HOVER_HINT,
    enabled: pickable,
    onSelect: handleSelect,
    onFocus: handleFocus,
  });
  const baseWidth = def.width ?? def.radius * 2;
  const baseDepth = def.depth ?? def.radius * 2;
  const height = def.height;

  const parts = useMemo(
    () => buildTexturedPropParts(entityId, baseWidth, height, baseDepth),
    [entityId, baseWidth, height, baseDepth],
  );
  const materials = useMemo(
    () => createTexturedMaterials(getTexturedStageTextures()),
    [],
  );

  useEffect(() => {
    return () => {
      if (parts) {
        for (const part of parts) part.geometry.dispose();
      }
    };
  }, [parts]);

  useEffect(() => {
    return () => disposeTexturedMaterials(materials);
  }, [materials]);

  useEffect(() => {
    for (const key of HIGHLIGHTABLE_MATERIAL_KEYS) {
      const material = materials[key] as MeshStandardMaterial;
      material.emissive.set(highlighted ? HIGHLIGHT_EMISSIVE : '#000000');
      material.emissiveIntensity = highlighted ? HIGHLIGHT_EMISSIVE_INTENSITY : 0;
    }
  }, [highlighted, materials]);

  const getSynchronizedEntity = (liveFrame: StageFrame | null) => {
    if (!liveFrame) return initialState;
    const liveEntity = liveFrame.entitiesById.get(entityId);
    if (!liveEntity) return initialState;
    if (!uiFrame) return liveEntity;

    resolveGatedStateInto(
      liveEntity,
      initialState,
      lastSyncedEntityRef.current,
      (entity) => entity.cueId,
      ENTITY_GATE_SLOT,
    );
    return ENTITY_GATE_SLOT.state;
  };

  const syncEntityTransform = (entity: EvaluatedEntityState) => {
    const group = groupRef.current;
    if (!group) return;
    lastSyncedEntityRef.current = entity;
    group.visible = entity.visible;
    group.position.set(entity.position.x, entity.position.y, entity.position.z);
    group.rotation.set(0, entity.rotationYRad, 0);

    const liveW = entity.size?.x ?? baseWidth;
    const liveH = entity.size?.y ?? height;
    const liveD = entity.size?.z ?? baseDepth;
    const sx = baseWidth > 1e-5 ? liveW / baseWidth : 1;
    const sy = height > 1e-5 ? liveH / height : 1;
    const sz = baseDepth > 1e-5 ? liveD / baseDepth : 1;
    const pivotOffsetY = (entity.pivotRatio ?? def.pivotRatio ?? 0) * liveH;

    if (tiltGroupRef.current) {
      tiltGroupRef.current.position.set(0, pivotOffsetY, 0);
      tiltGroupRef.current.rotation.set(
        entity.pitchRad ?? 0,
        0,
        entity.rollRad ?? 0,
        'YXZ',
      );
    }
    if (pivotOffsetRef.current) {
      pivotOffsetRef.current.position.set(0, -pivotOffsetY, 0);
    }
    if (scaleGroupRef.current) {
      scaleGroupRef.current.scale.set(sx, sy, sz);
    }
  };

  // Pre-paint alignment so the React reconciler never resets a 60fps transform.
  useLayoutEffect(() => {
    syncEntityTransform(getSynchronizedEntity(frameRef.current));
  });

  useFrame(() => {
    syncEntityTransform(getSynchronizedEntity(frameRef.current));
  }, STAGE_FRAME_PRIORITY.RIG_TRANSFORMS);

  if (!parts) return null;

  return (
    <group ref={groupRef} {...pointerHandlers}>
      <group ref={tiltGroupRef}>
        <group ref={pivotOffsetRef}>
          <group ref={scaleGroupRef}>
            {parts.map((part, index) => (
              <mesh
                key={index}
                geometry={part.geometry}
                material={materials[part.material]}
              />
            ))}
            {entityId === 'lamp' ? (
              <pointLight
                position={[0, height * 0.72, 0]}
                intensity={1.6}
                distance={3}
                decay={2}
                color="#ffd9a0"
              />
            ) : null}
          </group>
        </group>
      </group>
    </group>
  );
};

function areTexturedEntityPropsEqual(
  prev: TexturedEntityProps,
  next: TexturedEntityProps,
): boolean {
  return (
    prev.entityId === next.entityId &&
    prev.frameRef === next.frameRef &&
    prev.onSelect === next.onSelect &&
    prev.onFocus === next.onFocus &&
    (prev.pickable ?? true) === (next.pickable ?? true) &&
    prev.initialState.def === next.initialState.def &&
    prev.initialState.cueId === next.initialState.cueId &&
    prev.initialState.highlighted === next.initialState.highlighted &&
    prev.initialState.visible === next.initialState.visible
  );
}

export const TexturedEntity = React.memo(
  TexturedEntityComponent,
  areTexturedEntityPropsEqual,
);
