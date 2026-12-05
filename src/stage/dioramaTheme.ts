// Adapted from stageflow/stageplay src/stage/dioramaTheme.ts (read-only reference).
/**
 * Theme color mapping for the 3D WebGL Diorama Canvas.
 * Frequency Over Force ships a single fixed light theme (ScriptFlow Warm Stone), so the
 * canvas, fog and metric grid palette resolve to the 'light' branch with zero extra
 * WebGL draw calls or shader passes.
 *
 * The light branch reads `src/design/palette.ts`, so the 2D surfaces and the 3D backdrop
 * move together when the palette is refreshed. The 'warm' and 'dark' branches stay as
 * explicit literals from the reference implementation; this project never selects them.
 */

import type { AppThemeCategory } from '../core/stage/types';
import { DIORAMA_COLORS, DIORAMA_OPACITIES } from '../design';

export interface DioramaThemeColors {
  /** Backdrop behind the transparent canvas: the diorama's own, dimmed tone. */
  bg: string;
  /** Fog colour: geometry fades into the backdrop, so it must match `bg`. */
  fog: string;
  /** One dot of the backdrop's dot grid, as a CSS colour. */
  dot: string;
  gridCell: string;
  gridSection: string;
  borderLine: string;
  axisLine: string;
  ringColor: string;
  floorColor: string;
  floorOpacity: number;
  borderOpacity: number;
  /** Ground ring that marks the currently selected entity. */
  selectionRing: string;
}

/**
 * The single fixed theme category used by the Frequency Over Force diorama.
 */
export const DIORAMA_THEME_CATEGORY: AppThemeCategory = 'light';

export function getDioramaThemeColors(
  category: AppThemeCategory = DIORAMA_THEME_CATEGORY
): DioramaThemeColors {
  if (category === 'warm') {
    return {
      bg: '#f3efe6',
      fog: '#f3efe6',
      dot: 'rgba(28, 25, 23, 0.12)',
      gridCell: '#e4dccb',
      gridSection: '#cfc4af',
      borderLine: '#9e8c75',
      axisLine: '#b5a48d',
      ringColor: '#9e8c75',
      floorColor: '#faf7f0',
      floorOpacity: 0.95,
      borderOpacity: 0.65,
      selectionRing: '#b45309',
    };
  }

  if (category === 'dark') {
    return {
      bg: '#0c0a09',
      fog: '#0c0a09',
      dot: 'rgba(255, 255, 255, 0.12)',
      gridCell: '#1c1917',
      gridSection: '#2c2825',
      borderLine: '#38bdf8',
      axisLine: '#38bdf8',
      ringColor: '#38bdf8',
      floorColor: '#171514',
      floorOpacity: 0.92,
      borderOpacity: 0.35,
      selectionRing: '#fbbf24',
    };
  }

  // Light (Warm Stone baseline default): every tone comes from the shared palette, so the
  // stage can never drift from the surfaces drawn over it.
  return {
    bg: DIORAMA_COLORS.bg,
    // Fog must match the backdrop, or geometry fades into the wrong tone.
    fog: DIORAMA_COLORS.bg,
    dot: DIORAMA_COLORS.dot,
    gridCell: DIORAMA_COLORS.gridCell,
    gridSection: DIORAMA_COLORS.gridSection,
    borderLine: DIORAMA_COLORS.borderLine,
    axisLine: DIORAMA_COLORS.axisLine,
    ringColor: DIORAMA_COLORS.ringColor,
    floorColor: DIORAMA_COLORS.floorColor,
    floorOpacity: DIORAMA_OPACITIES.floor,
    borderOpacity: DIORAMA_OPACITIES.border,
    selectionRing: DIORAMA_COLORS.selectionRing,
  };
}
