import { describe, expect, it } from 'vitest';
import {
  HUD_OPACITY_LEVELS,
  HUD_PANEL_IDS,
  FILM_TITLE_H,
  PANEL_HEADER_H,
  PANEL_MIN,
  SHOT_PILL_BAND_H,
  TIMELINE_PANEL_H,
  createDefaultLayout,
  createDefaultOpacity,
  createDefaultVisibility,
  filmHeightFor,
  loadHudOpacity,
  type HudBounds,
  type HudPanelId,
  type HudRect,
} from '../src/ui/hudLayout';

const EDGE = 16;

const SIZES: HudBounds[] = [
  { w: 1280, h: 672 },
  { w: 1024, h: 720 },
  { w: 1920, h: 972 },
  { w: 1280, h: 560 },
];

const PAIRS: Array<[HudPanelId, HudPanelId]> = [
  ['script', 'inspector'],
  ['script', 'timeline'],
  ['script', 'film'],
  ['inspector', 'timeline'],
  ['inspector', 'film'],
  ['timeline', 'film'],
];

function overlaps(a: HudRect, b: HudRect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

describe('default HUD layout', () => {
  it('puts the film top-left and centres the timeline on the bottom edge', () => {
    for (const bounds of SIZES) {
      const layout = createDefaultLayout(bounds);
      expect(layout.film.x).toBe(EDGE);
      expect(layout.film.y).toBe(SHOT_PILL_BAND_H);
      const centre = layout.timeline.x + layout.timeline.w / 2;
      expect(Math.abs(centre - bounds.w / 2)).toBeLessThanOrEqual(1);
      expect(layout.timeline.y + layout.timeline.h).toBe(bounds.h - EDGE);
      expect(layout.timeline.h).toBe(TIMELINE_PANEL_H);
    }
  });

  it('starts the whole top row below the band the shot pill occupies', () => {
    expect(SHOT_PILL_BAND_H).toBeGreaterThan(EDGE);
    for (const bounds of SIZES) {
      const layout = createDefaultLayout(bounds);
      for (const id of ['film', 'script', 'inspector'] as const) {
        expect(layout[id].y).toBe(SHOT_PILL_BAND_H);
      }
    }
  });

  it('never overlaps two panels', () => {
    for (const bounds of SIZES) {
      const layout = createDefaultLayout(bounds);
      for (const [left, right] of PAIRS) {
        expect(overlaps(layout[left], layout[right])).toBe(false);
      }
    }
  });

  it('keeps every panel inside the stage and at or above its minimum size', () => {
    for (const bounds of SIZES) {
      const layout = createDefaultLayout(bounds);
      for (const id of HUD_PANEL_IDS) {
        const rect = layout[id];
        expect(rect.x).toBeGreaterThanOrEqual(0);
        expect(rect.y).toBeGreaterThanOrEqual(0);
        expect(rect.x + rect.w).toBeLessThanOrEqual(bounds.w);
        expect(rect.y + rect.h).toBeLessThanOrEqual(bounds.h);
        expect(rect.w).toBeGreaterThanOrEqual(PANEL_MIN[id].w);
        expect(rect.h).toBeGreaterThanOrEqual(PANEL_MIN[id].h);
      }
    }
  });

  it('uses the shared panel header height for the film title bar', () => {
    expect(FILM_TITLE_H).toBe(PANEL_HEADER_H);
  });

  it('keeps the film window at 16:9 plus its title bar', () => {
    for (const bounds of SIZES) {
      const layout = createDefaultLayout(bounds);
      expect(layout.film.h).toBe(filmHeightFor(layout.film.w));
    }
  });
});

describe('HUD panel visibility', () => {
  it('starts with every panel displayed', () => {
    const visibility = createDefaultVisibility();
    for (const id of HUD_PANEL_IDS) {
      expect(visibility[id]).toBe(true);
    }
  });
});

describe('HUD opacity', () => {
  it('offers the four whole-panel levels and starts fully opaque', () => {
    expect(HUD_OPACITY_LEVELS).toEqual([1, 0.8, 0.6, 0.4]);
    expect(createDefaultOpacity()).toBe(1);
  });

  it('falls back to full opacity when nothing is stored', () => {
    expect(loadHudOpacity()).toBe(1);
  });
});
