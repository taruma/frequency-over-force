import React, { useCallback, useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { Group, Mesh } from 'three';
import type { EvaluatedEntityState, StageFrame } from '../core/stage/types';
import { STAGE_FRAME_PRIORITY } from './stageSyncGate';
import { getDioramaThemeColors } from './dioramaTheme';
import { getHoverTarget, subscribeHover } from './hoverChannel';

/** Resolved once at module scope: the ring colour never changes at runtime. */
const SELECTION_RING_COLOR = getDioramaThemeColors().selectionRing;

/** Height of every marker above the surface it is drawn on. */
const MARKER_LIFT_M = 0.02;

/** Clearance between a figure's body and its ring. */
const CIRCLE_PADDING_M = 0.24;

/** Stroke width of a prop's top-face outline, per variant. */
const OUTLINE_STROKE_M = { selection: 0.05, hover: 0.03 } as const;

/** Extra width of the contrasting edge drawn under a stroke, per marker shape. */
const HALO_CIRCLE_BAND = 0.04;
const HALO_OUTLINE_STROKE_M = 0.02;

/** Coplanar strokes: the halo is drawn first, the core on top of it. */
const HALO_RENDER_ORDER = 1;
const CORE_RENDER_ORDER = 2;

export type GroundMarkerVariant = keyof typeof OUTLINE_STROKE_M;

/** Scales the unit ring to the figure or floor mark it stands under. */
function placeCircle(circle: Group, state: EvaluatedEntityState): void {
  const width = state.size?.x ?? state.def.width ?? 0.5;
  const depth = state.size?.z ?? state.def.depth ?? 0.5;
  const radius = Math.max(width, depth) * 0.5 + CIRCLE_PADDING_M;
  circle.scale.set(radius, 1, radius);
}

/**
 * Lays the four unit planes along the edges of a prop's top face. The stroke sits inside the
 * face, so it always lies on the prop's own surface instead of floating beyond it (a stage
 * riser's outline belongs on the riser, not in the air beside it).
 */
function placeOutline(
  front: Mesh,
  back: Mesh,
  left: Mesh,
  right: Mesh,
  state: EvaluatedEntityState,
  stroke: number,
): void {
  const width = state.size?.x ?? state.def.width ?? 0.5;
  const depth = state.size?.z ?? state.def.depth ?? 0.5;
  const halfWidth = width * 0.5;
  const halfDepth = depth * 0.5;
  const halfStroke = stroke * 0.5;
  const sideLength = Math.max(0.001, depth - stroke * 2);
  front.position.set(0, 0, halfDepth - halfStroke);
  front.scale.set(width, stroke, 1);
  back.position.set(0, 0, -halfDepth + halfStroke);
  back.scale.set(width, stroke, 1);
  left.position.set(-halfWidth + halfStroke, 0, 0);
  left.scale.set(stroke, sideLength, 1);
  right.position.set(halfWidth - halfStroke, 0, 0);
  right.scale.set(stroke, sideLength, 1);
}

interface GroundMarkerProps {
  frameRef: React.RefObject<StageFrame>;
  /** The entity to mark right now, or null for none. Read every frame. */
  resolveEntityId: () => string | null;
  variant: GroundMarkerVariant;
  color: string;
  opacity: number;
  /** Optional contrasting edge under the stroke, so the marker reads on any surface. */
  haloColor?: string;
}

/**
 * Marker that follows one entity's live position: a ring on the ground under figures and
 * floor marks, an outline on the top face of props.
 *
 * Reads `frameRef.current` inside `useFrame` and mutates transforms directly: no React
 * state, no per-frame allocation.
 */
const GroundMarker: React.FC<GroundMarkerProps> = ({
  frameRef,
  resolveEntityId,
  variant,
  color,
  opacity,
  haloColor,
}) => {
  const groupRef = useRef<Group | null>(null);
  const circleRef = useRef<Group | null>(null);
  const outlineRef = useRef<Group | null>(null);
  const frontRef = useRef<Mesh | null>(null);
  const backRef = useRef<Mesh | null>(null);
  const leftRef = useRef<Mesh | null>(null);
  const rightRef = useRef<Mesh | null>(null);
  const haloFrontRef = useRef<Mesh | null>(null);
  const haloBackRef = useRef<Mesh | null>(null);
  const haloLeftRef = useRef<Mesh | null>(null);
  const haloRightRef = useRef<Mesh | null>(null);

  useFrame(() => {
    const group = groupRef.current;
    const circle = circleRef.current;
    const outline = outlineRef.current;
    const front = frontRef.current;
    const back = backRef.current;
    const left = leftRef.current;
    const right = rightRef.current;
    const haloFront = haloFrontRef.current;
    const haloBack = haloBackRef.current;
    const haloLeft = haloLeftRef.current;
    const haloRight = haloRightRef.current;
    if (!group || !circle || !outline || !front || !back || !left || !right) return;

    const entityId = resolveEntityId();
    const state = entityId ? frameRef.current.entitiesById.get(entityId) : undefined;
    if (!state) {
      group.visible = false;
      return;
    }

    group.visible = true;
    const isCircle = state.def.kind !== 'prop';
    // Props are solid bodies: an outline at their base would hide under the body, so it goes
    // on the top face, which the camera always sees. Figures keep their ring on the ground.
    const surfaceY = isCircle
      ? state.position.y
      : state.position.y + (state.size?.y ?? state.def.height);
    group.position.set(state.position.x, surfaceY + MARKER_LIFT_M, state.position.z);
    circle.visible = isCircle;
    outline.visible = !isCircle;
    if (isCircle) {
      placeCircle(circle, state);
    } else {
      outline.rotation.y = state.rotationYRad;
      const stroke = OUTLINE_STROKE_M[variant];
      placeOutline(front, back, left, right, state, stroke);
      if (haloFront && haloBack && haloLeft && haloRight) {
        placeOutline(
          haloFront,
          haloBack,
          haloLeft,
          haloRight,
          state,
          stroke + HALO_OUTLINE_STROKE_M * 2,
        );
      }
    }
  }, STAGE_FRAME_PRIORITY.RIG_TRANSFORMS);

  const [circleInner, circleOuter] = variant === 'selection' ? [0.86, 1] : [0.93, 1];
  const edgeRefs = [frontRef, backRef, leftRef, rightRef];
  const haloEdgeRefs = [haloFrontRef, haloBackRef, haloLeftRef, haloRightRef];

  return (
    <group ref={groupRef} visible={false}>
      <group ref={circleRef}>
        {haloColor ? (
          <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={HALO_RENDER_ORDER}>
            <ringGeometry
              args={[circleInner - HALO_CIRCLE_BAND, circleOuter + HALO_CIRCLE_BAND, 48]}
            />
            <meshBasicMaterial color={haloColor} transparent opacity={opacity} depthWrite={false} />
          </mesh>
        ) : null}
        <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={CORE_RENDER_ORDER}>
          <ringGeometry args={[circleInner, circleOuter, 48]} />
          <meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} />
        </mesh>
      </group>
      <group ref={outlineRef}>
        {haloColor
          ? haloEdgeRefs.map((edgeRef, index) => (
              <mesh
                key={'halo-' + index}
                ref={edgeRef}
                rotation={[-Math.PI / 2, 0, 0]}
                renderOrder={HALO_RENDER_ORDER}
              >
                <planeGeometry args={[1, 1]} />
                <meshBasicMaterial
                  color={haloColor}
                  transparent
                  opacity={opacity}
                  depthWrite={false}
                />
              </mesh>
            ))
          : null}
        {edgeRefs.map((edgeRef, index) => (
          <mesh
            key={index}
            ref={edgeRef}
            rotation={[-Math.PI / 2, 0, 0]}
            renderOrder={CORE_RENDER_ORDER}
          >
            <planeGeometry args={[1, 1]} />
            <meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
};

export interface SelectionRingProps {
  frameRef: React.RefObject<StageFrame>;
  entityId: string | null;
}

/** Theme-coloured marker on the selected entity. */
export const SelectionRing: React.FC<SelectionRingProps> = ({ frameRef, entityId }) => (
  <GroundMarker
    frameRef={frameRef}
    resolveEntityId={() => entityId}
    variant="selection"
    color={SELECTION_RING_COLOR}
    opacity={0.95}
  />
);

export interface HoverRingProps {
  frameRef: React.RefObject<StageFrame>;
  /** The selected entity already carries the selection marker; hovering it adds nothing. */
  selectedEntityId: string | null;
  /** Stroke colour for the active look. */
  color: string;
  /** Contrasting edge under the stroke, so the ring reads on light and dark surfaces alike. */
  haloColor: string;
}

/**
 * Lighter marker on the hovered entity. It reads the hover channel inside
 * `useFrame`, and wakes a paused (demand-mode) canvas for one frame per hover change.
 */
export const HoverRing: React.FC<HoverRingProps> = ({
  frameRef,
  selectedEntityId,
  color,
  haloColor,
}) => {
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => subscribeHover(() => invalidate()), [invalidate]);

  const resolveHoveredEntityId = useCallback(() => {
    const hovered = getHoverTarget();
    return hovered && hovered.id !== selectedEntityId ? hovered.id : null;
  }, [selectedEntityId]);

  return (
    <GroundMarker
      frameRef={frameRef}
      resolveEntityId={resolveHoveredEntityId}
      variant="hover"
      color={color}
      haloColor={haloColor}
      opacity={0.8}
    />
  );
};
