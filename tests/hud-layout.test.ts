import { afterEach, describe, expect, it } from 'vitest';
import {
  FILM_DIORAMA_WIDTH_RATIO,
  FILM_MAX_W,
  FILM_MIN_W,
  STAGECAM_MAX_W,
  STAGECAM_MIN_W,
  STAGECAM_WIDTH_RATIO,
  HUD_OPACITY_MAX,
  HUD_OPACITY_MIN,
  HUD_OPACITY_STEP,
  HUD_LAYOUT_IDS,
  HUD_PANEL_IDS,
  FILM_TITLE_H,
  PANEL_HEADER_H,
  PANEL_MIN,
  SHOT_PILL_BAND_H,
  TIMELINE_PANEL_H,
  clamp,
  clearFilmDioramaRect,
  clearStageCamRect,
  createDefaultFilmDioramaRect,
  createDefaultStageCamRect,
  createDefaultLayout,
  createDefaultOpacity,
  createDefaultVisibility,
  filmHeightFor,
  loadFilmDioramaRect,
  loadStageCamRect,
  loadHudOpacity,
  saveFilmDioramaRect,
  saveHudOpacity,
  saveStageCamRect,
  stageCamHeightFor,
  type HudBounds,
  type HudLayoutPanelId,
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

const PAIRS: Array<[HudLayoutPanelId, HudLayoutPanelId]> = [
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
      for (const id of HUD_LAYOUT_IDS) {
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
    const ids: HudPanelId[] = [...HUD_PANEL_IDS];
    expect(ids).toContain('stagecam');
    for (const id of ids) {
      expect(visibility[id]).toBe(true);
    }
  });
});

describe('Film & Diorama film rectangle', () => {
  it('defaults to bottom-left at a quarter of the stage, 16:9 plus its title bar', () => {
    for (const bounds of SIZES) {
      const rect = createDefaultFilmDioramaRect(bounds);
      const width = clamp(
        Math.round(bounds.w * FILM_DIORAMA_WIDTH_RATIO),
        FILM_MIN_W,
        FILM_MAX_W,
      );
      expect(rect.w).toBe(width);
      expect(rect.h).toBe(filmHeightFor(width));
      expect(rect.x).toBe(EDGE);
      expect(rect.y + rect.h).toBe(bounds.h - EDGE);
      expect(rect.x + rect.w).toBeLessThanOrEqual(bounds.w);
    }
  });

  it('keeps its own rectangle, apart from the Details arrangement', () => {
    const store = new Map<string, string>();
    (globalThis as unknown as { window?: unknown }).window = {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, value);
        },
        removeItem: (key: string) => {
          store.delete(key);
        },
      },
    };
    expect(loadFilmDioramaRect()).toBeNull();
    const dragged: HudRect = { x: 40, y: 60, w: 300, h: filmHeightFor(300) };
    saveFilmDioramaRect(dragged);
    expect(loadFilmDioramaRect()).toEqual(dragged);
    clearFilmDioramaRect();
    expect(loadFilmDioramaRect()).toBeNull();
    delete (globalThis as unknown as { window?: unknown }).window;
  });
});

describe('Stage camera window rectangle', () => {
  it('defaults to bottom-right at a quarter of the stage, 16:9 plus its title bar', () => {
    for (const bounds of SIZES) {
      const rect = createDefaultStageCamRect(bounds);
      const width = clamp(
        Math.round(bounds.w * STAGECAM_WIDTH_RATIO),
        STAGECAM_MIN_W,
        STAGECAM_MAX_W,
      );
      expect(rect.w).toBe(width);
      expect(rect.h).toBe(stageCamHeightFor(width));
      expect(rect.x + rect.w).toBe(bounds.w - EDGE);
      expect(rect.y + rect.h).toBe(bounds.h - EDGE);
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.y).toBeGreaterThanOrEqual(0);
    }
  });

  it('stays out of the shared arrangement', () => {
    for (const bounds of SIZES) {
      expect(Object.keys(createDefaultLayout(bounds))).not.toContain('stagecam');
    }
    expect(HUD_LAYOUT_IDS as readonly string[]).not.toContain('stagecam');
    expect(HUD_PANEL_IDS as readonly string[]).toContain('stagecam');
  });

  it('keeps its own persisted rectangle', () => {
    const store = new Map<string, string>();
    (globalThis as unknown as { window?: unknown }).window = {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, value);
        },
        removeItem: (key: string) => {
          store.delete(key);
        },
      },
    };
    expect(loadStageCamRect()).toBeNull();
    const dragged: HudRect = { x: 900, y: 420, w: 280, h: stageCamHeightFor(280) };
    saveStageCamRect(dragged);
    expect(loadStageCamRect()).toEqual(dragged);
    clearStageCamRect();
    expect(loadStageCamRect()).toBeNull();
    delete (globalThis as unknown as { window?: unknown }).window;
  });
});

describe('HUD opacity', () => {
  const OPACITY_KEY = 'fof-hud-opacity-v1';

  /** Stubs `window.localStorage` so persistence can be exercised without a browser. */
  function stubStorage(): Map<string, string> {
    const store = new Map<string, string>();
    (globalThis as unknown as { window?: unknown }).window = {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, value);
        },
        removeItem: (key: string) => {
          store.delete(key);
        },
      },
    };
    return store;
  }

  afterEach(() => {
    delete (globalThis as unknown as { window?: unknown }).window;
  });

  it('offers one continuous range and starts fully opaque', () => {
    expect([HUD_OPACITY_MIN, HUD_OPACITY_MAX, HUD_OPACITY_STEP]).toEqual([40, 100, 10]);
    expect(createDefaultOpacity()).toBe(100);
  });

  it('falls back to full opacity when nothing is stored', () => {
    expect(loadHudOpacity()).toBe(100);
  });

  it('remembers the slider value and clamps what it is given', () => {
    stubStorage();
    saveHudOpacity(70);
    expect(loadHudOpacity()).toBe(70);
    saveHudOpacity(5);
    expect(loadHudOpacity()).toBe(40);
    saveHudOpacity(400);
    expect(loadHudOpacity()).toBe(100);
  });

  it('reads a fraction stored by an earlier build as percent', () => {
    const store = stubStorage();
    store.set(OPACITY_KEY, '0.6');
    expect(loadHudOpacity()).toBe(60);
  });
});
