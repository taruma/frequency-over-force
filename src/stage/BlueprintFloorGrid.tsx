// Adapted from stageflow/stageplay src/stage/BlueprintFloorGrid.tsx (read-only reference).
/**
 * Minimalist Blueprint Architectural Floor Grid & Compass Reference.
 * 1 unit = 1 meter. Y = 0 is the stage floor plane.
 * Frequency Over Force uses the fixed light blueprint palette with zero extra draw calls.
 *
 * Trimmed from the StageFlow original: the drei <Text> cardinal markers were removed
 * (troika font preloading suspends the whole Canvas subtree until the font resolves),
 * and the theme category prop was dropped in favour of the fixed dark palette.
 */

import React, { useEffect, useMemo } from 'react';
import { Grid, Line } from '@react-three/drei';
import * as THREE from 'three';
import type { StageFloorMode } from '../core/stage/types';
import { getDioramaThemeColors } from './dioramaTheme';

/**
 * The floor plane is 2.4x the stage, so these shares of its radius keep the whole stage
 * footprint lifted and let the floor dissolve into the backdrop beyond it.
 */
const FLOOR_FADE_START = 0.42;
const FLOOR_FADE_END = 0.8;

/**
 * Radial alpha falloff for the floor: a soft pool under the stage instead of a sheet with a
 * hard edge, so the dimmed dot-grid backdrop shows around and through it.
 */
function createFloorFadeTexture(): THREE.CanvasTexture {
  const size = 256;
  const half = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(half, half, 0, half, half, half * FLOOR_FADE_END);
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(FLOOR_FADE_START / FLOOR_FADE_END, '#ffffff');
    gradient.addColorStop(1, '#000000');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  // An alpha map reads its green channel as coverage, so it must not be colour-managed.
  texture.colorSpace = THREE.NoColorSpace;
  return texture;
}

export interface BlueprintFloorGridProps {
  width: number;
  depth: number;
  gridStep: number;
  floorMode?: StageFloorMode;
}

export const BlueprintFloorGrid: React.FC<BlueprintFloorGridProps> = React.memo(({
  width,
  depth,
  gridStep,
  floorMode = 'solid',
}) => {
  const halfW = width * 0.5;
  const halfD = depth * 0.5;
  const themeColors = useMemo(() => getDioramaThemeColors(), []);

  // Perimeter stage boundary rectangle
  const borderPoints = useMemo<Array<[number, number, number]>>(
    () => [
      [-halfW, 0.005, -halfD],
      [halfW, 0.005, -halfD],
      [halfW, 0.005, halfD],
      [-halfW, 0.005, halfD],
      [-halfW, 0.005, -halfD],
    ],
    [halfW, halfD]
  );

  // Origin center crosshairs (X and Z axes)
  const xAxisPoints = useMemo<Array<[number, number, number]>>(
    () => [
      [-halfW, 0.006, 0],
      [halfW, 0.006, 0],
    ],
    [halfW]
  );
  const zAxisPoints = useMemo<Array<[number, number, number]>>(
    () => [
      [0, 0.006, -halfD],
      [0, 0.006, halfD],
    ],
    [halfD]
  );

  // Downstage (+Z) and Upstage (-Z) ground rails: cheap, font-free orientation marks.
  const downstagePoints = useMemo<Array<[number, number, number]>>(
    () => [
      [-halfW * 0.25, 0.004, halfD - 0.12],
      [halfW * 0.25, 0.004, halfD - 0.12],
    ],
    [halfW, halfD]
  );
  const upstagePoints = useMemo<Array<[number, number, number]>>(
    () => [
      [-halfW * 0.25, 0.004, -halfD + 0.12],
      [halfW * 0.25, 0.004, -halfD + 0.12],
    ],
    [halfW, halfD]
  );

  const ringGeom = useMemo(
    () => new THREE.RingGeometry(0.18, 0.21, 32),
    []
  );

  const floorFade = useMemo(() => createFloorFadeTexture(), []);

  useEffect(() => {
    return () => {
      ringGeom.dispose();
      floorFade.dispose();
    };
  }, [ringGeom, floorFade]);

  if (floorMode === 'off') return null;

  return (
    <group>
      {/* Soft floor pool that anchors the stage and its grid (hidden in 'grid' mode to inspect -Y geometry) */}
      {floorMode === 'solid' && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
          <planeGeometry args={[width * 2.4, depth * 2.4]} />
          <meshBasicMaterial
            color={themeColors.floorColor}
            transparent
            opacity={themeColors.floorOpacity}
            alphaMap={floorFade}
          />
        </mesh>
      )}

      {/* Dual-cadence precision metric grid (1m major, 0.25m minor) */}
      <Grid
        position={[0, 0, 0]}
        args={[width, depth]}
        cellSize={gridStep * 0.25}
        cellThickness={0.5}
        cellColor={themeColors.gridCell}
        sectionSize={gridStep}
        sectionThickness={1.1}
        sectionColor={themeColors.gridSection}
        fadeDistance={28}
        fadeStrength={1.2}
        infiniteGrid
      />

      {/* Active Stage Perimeter Frame */}
      <Line
        points={borderPoints}
        color={themeColors.borderLine}
        lineWidth={1.2}
        transparent
        opacity={themeColors.borderOpacity}
      />

      {/* Center X & Z Axis Guides */}
      <Line
        points={xAxisPoints}
        color={themeColors.axisLine}
        lineWidth={1}
        transparent
        opacity={0.3}
      />
      <Line
        points={zAxisPoints}
        color={themeColors.axisLine}
        lineWidth={1}
        transparent
        opacity={0.3}
      />

      {/* Downstage / Upstage Orientation Rails */}
      <Line
        points={downstagePoints}
        color={themeColors.borderLine}
        lineWidth={1.4}
        transparent
        opacity={0.45}
      />
      <Line
        points={upstagePoints}
        color={themeColors.axisLine}
        lineWidth={1.4}
        transparent
        opacity={0.35}
      />

      {/* Origin (0,0,0) Center Reticle */}
      <mesh
        geometry={ringGeom}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.008, 0]}
      >
        <meshBasicMaterial
          color={themeColors.ringColor}
          transparent
          opacity={0.5}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
});
