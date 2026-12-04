// Adapted from stageflow/stageplay src/stage/dioramaTheme.ts (read-only reference).
/**
 * Theme color mapping for the 3D WebGL Diorama Canvas.
 * Frequency Over Force ships a single fixed light theme (ScriptFlow Warm Stone), so the
 * canvas, fog and metric grid palette resolve to the 'light' branch with zero extra
 * WebGL draw calls or shader passes.
 */

import type { AppThemeCategory } from '../core/stage/types';

export interface DioramaThemeColors {
  bg: string;
  fog: string;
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

  // Light (Warm Stone baseline default)
  return {
    bg: '#f5f5f4',
    fog: '#f5f5f4',
    gridCell: '#e1dedb',
    gridSection: '#cbc6c1',
    borderLine: '#78716c',
    axisLine: '#a8a29e',
    ringColor: '#78716c',
    floorColor: '#ffffff',
    floorOpacity: 0.95,
    borderOpacity: 0.65,
    selectionRing: '#d97706',
  };
}
