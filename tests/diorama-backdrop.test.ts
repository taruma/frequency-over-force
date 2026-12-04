import { describe, expect, it } from 'vitest';
import {
  BACKDROP_DOT_GAP_PX,
  BACKDROP_DOT_RADIUS_PX,
  buildDioramaBackdropStyle,
} from '../src/stage/dioramaBackdrop';
import { getDioramaThemeColors } from '../src/stage/dioramaTheme';

/** The app background (`--app-bg`) the diorama backdrop is dimmed against. */
const APP_BACKGROUND = '#f5f5f4';

/** WCAG relative luminance of a `#rrggbb` colour. */
function relativeLuminance(hex: string): number {
  const channel = (value: number): number => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const rgb = parseInt(hex.slice(1), 16);
  return (
    0.2126 * channel((rgb >> 16) & 255) +
    0.7152 * channel((rgb >> 8) & 255) +
    0.0722 * channel(rgb & 255)
  );
}

describe('diorama backdrop', () => {
  const colors = getDioramaThemeColors();

  it('dims the backdrop a little below the app background without going dark', () => {
    const backdrop = relativeLuminance(colors.bg);
    const app = relativeLuminance(APP_BACKGROUND);
    expect(backdrop).toBeLessThan(app);
    // "A little": one step down, still a light surface.
    expect(app - backdrop).toBeLessThan(0.2);
    expect(backdrop).toBeGreaterThan(0.7);
  });

  it('fades geometry into the colour the backdrop shows', () => {
    expect(colors.fog).toBe(colors.bg);
  });

  it('lays a subtle dot grid over it', () => {
    const match = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(colors.dot);
    expect(match).not.toBeNull();
    const alpha = Number(match?.[4]);
    expect(alpha).toBeGreaterThan(0.05);
    expect(alpha).toBeLessThan(0.25);
  });

  it('paints the backdrop as a screen-fixed grid of separate dots', () => {
    const style = buildDioramaBackdropStyle(colors);
    expect(style.backgroundColor).toBe(colors.bg);
    expect(style.backgroundImage).toContain('radial-gradient');
    expect(style.backgroundImage).toContain(colors.dot);
    expect(style.backgroundSize).toBe(
      BACKDROP_DOT_GAP_PX + 'px ' + BACKDROP_DOT_GAP_PX + 'px',
    );
    // Dots must stay dots, never a line.
    expect(BACKDROP_DOT_RADIUS_PX * 2).toBeLessThan(BACKDROP_DOT_GAP_PX / 4);
  });
});
