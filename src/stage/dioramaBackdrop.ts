/**
 * The diorama's backdrop: a dimmed tone with a dot grid, painted by the page behind the
 * transparent WebGL canvas.
 *
 * Pure module: no React, DOM or three imports, so the pattern is unit-testable.
 */

import type { DioramaThemeColors } from './dioramaTheme';

/** Distance between two dots of the backdrop grid, in CSS pixels. */
export const BACKDROP_DOT_GAP_PX = 20;
/** Radius of one dot, in CSS pixels. Small enough that neighbouring dots never merge. */
export const BACKDROP_DOT_RADIUS_PX = 1.25;

export interface DioramaBackdropStyle {
  backgroundColor: string;
  backgroundImage: string;
  backgroundSize: string;
}

/**
 * CSS for the diorama's backdrop. The dot grid is screen-fixed, like the canvas of a design
 * tool: it gives the stage a sense of place without competing with the metric floor grid,
 * which moves with the camera.
 */
export function buildDioramaBackdropStyle(colors: DioramaThemeColors): DioramaBackdropStyle {
  return {
    backgroundColor: colors.bg,
    backgroundImage:
      'radial-gradient(circle at center, ' +
      colors.dot +
      ' ' +
      BACKDROP_DOT_RADIUS_PX +
      'px, transparent ' +
      (BACKDROP_DOT_RADIUS_PX + 0.5) +
      'px)',
    backgroundSize: BACKDROP_DOT_GAP_PX + 'px ' + BACKDROP_DOT_GAP_PX + 'px',
  };
}
