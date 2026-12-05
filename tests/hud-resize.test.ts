import { describe, expect, it } from 'vitest';
import {
  FILM_MAX_W,
  FILM_MIN_W,
  HUD_RESIZE_HANDLES,
  STAGECAM_MAX_W,
  STAGECAM_MIN_W,
  filmHeightFor,
  resizeFilmRect,
  resizeRect,
  resizeStageCamRect,
  stageCamHeightFor,
  type HudBounds,
  type HudRect,
} from '../src/ui/hudLayout';
import { readRepoFile, stripComments } from './helpers/sourceText';

const BOUNDS: HudBounds = { w: 1280, h: 672 };
const MIN = { w: 280, h: 160 };
const ORIGIN: HudRect = { x: 400, y: 300, w: 320, h: 240 };
const RIGHT = ORIGIN.x + ORIGIN.w;
const BOTTOM = ORIGIN.y + ORIGIN.h;

describe('corner resize', () => {
  it('offers all four corners', () => {
    expect(HUD_RESIZE_HANDLES).toEqual(['nw', 'ne', 'sw', 'se']);
  });

  it('follows the dragged corner and anchors the opposite one', () => {
    expect(resizeRect(ORIGIN, 'se', 40, 30, BOUNDS, MIN)).toEqual({
      x: 400,
      y: 300,
      w: 360,
      h: 270,
    });

    const nw = resizeRect(ORIGIN, 'nw', -40, -30, BOUNDS, MIN);
    expect(nw.w).toBe(360);
    expect(nw.h).toBe(270);
    expect(nw.x + nw.w).toBe(RIGHT);
    expect(nw.y + nw.h).toBe(BOTTOM);

    const ne = resizeRect(ORIGIN, 'ne', 40, -30, BOUNDS, MIN);
    expect(ne.x).toBe(ORIGIN.x);
    expect(ne.y + ne.h).toBe(BOTTOM);
    expect(ne.w).toBe(360);

    const sw = resizeRect(ORIGIN, 'sw', -40, 30, BOUNDS, MIN);
    expect(sw.x + sw.w).toBe(RIGHT);
    expect(sw.y).toBe(ORIGIN.y);
    expect(sw.h).toBe(270);
  });

  it('never shrinks below the minimum size', () => {
    for (const handle of HUD_RESIZE_HANDLES) {
      // Shrinking means dragging a corner towards the window: east and south corners on
      // negative travel, west and north corners on positive travel.
      const west = handle === 'nw' || handle === 'sw';
      const north = handle === 'nw' || handle === 'ne';
      const next = resizeRect(
        ORIGIN,
        handle,
        west ? 1000 : -1000,
        north ? 1000 : -1000,
        BOUNDS,
        MIN,
      );
      expect(next.w).toBe(MIN.w);
      expect(next.h).toBe(MIN.h);
    }
  });

  it('never grows past the stage edge it is pinned to', () => {
    const se = resizeRect(ORIGIN, 'se', 5000, 5000, BOUNDS, MIN);
    expect(se.x + se.w).toBeLessThanOrEqual(BOUNDS.w);
    expect(se.y + se.h).toBeLessThanOrEqual(BOUNDS.h);

    const nw = resizeRect(ORIGIN, 'nw', -5000, -5000, BOUNDS, MIN);
    expect(nw.x).toBeGreaterThanOrEqual(0);
    expect(nw.y).toBeGreaterThanOrEqual(0);
    expect(nw.x + nw.w).toBe(RIGHT);
    expect(nw.y + nw.h).toBe(BOTTOM);
  });
});

describe('film resize', () => {
  // Centred, so every corner has room to grow in the direction it drags.
  const FILM: HudRect = { x: 400, y: 200, w: 320, h: filmHeightFor(320) };

  it('keeps the picture at 16:9 plus the title bar from every corner', () => {
    for (const handle of HUD_RESIZE_HANDLES) {
      const west = handle === 'nw' || handle === 'sw';
      const north = handle === 'nw' || handle === 'ne';
      const next = resizeFilmRect(FILM, handle, west ? -40 : 40, BOUNDS);
      expect(next.w).toBe(360);
      expect(next.h).toBe(filmHeightFor(360));
      expect(next.x).toBe(west ? FILM.x + FILM.w - next.w : FILM.x);
      expect(next.y).toBe(north ? FILM.y + FILM.h - next.h : FILM.y);
    }
  });

  it('stops at the smallest and the largest film width', () => {
    expect(resizeFilmRect(FILM, 'se', -5000, BOUNDS).w).toBe(FILM_MIN_W);
    expect(resizeFilmRect(FILM, 'se', 5000, BOUNDS).w).toBe(FILM_MAX_W);
  });

  it('keeps the window inside the stage from every corner', () => {
    for (const handle of HUD_RESIZE_HANDLES) {
      const next = resizeFilmRect(FILM, handle, handle === 'nw' || handle === 'sw' ? -5000 : 5000, BOUNDS);
      expect(next.x).toBeGreaterThanOrEqual(0);
      expect(next.y).toBeGreaterThanOrEqual(0);
      expect(next.x + next.w).toBeLessThanOrEqual(BOUNDS.w);
      expect(next.y + next.h).toBeLessThanOrEqual(BOUNDS.h);
    }
  });
});

describe('stage camera resize', () => {
  // Bottom-right, so the west corners have room to grow and the east ones meet the stage edge.
  const CAM: HudRect = { x: 900, y: 420, w: 320, h: stageCamHeightFor(320) };

  it('keeps the picture at 16:9 plus the title bar from every corner', () => {
    for (const handle of HUD_RESIZE_HANDLES) {
      const west = handle === 'nw' || handle === 'sw';
      const north = handle === 'nw' || handle === 'ne';
      const next = resizeStageCamRect(CAM, handle, west ? -40 : 40, BOUNDS);
      expect(next.w).toBe(360);
      expect(next.h).toBe(stageCamHeightFor(360));
      expect(next.x).toBe(west ? CAM.x + CAM.w - next.w : CAM.x);
      expect(next.y).toBe(north ? CAM.y + CAM.h - next.h : CAM.y);
    }
  });

  it('stops at the smallest and the largest width', () => {
    expect(resizeStageCamRect(CAM, 'se', -5000, BOUNDS).w).toBe(STAGECAM_MIN_W);
    // The east corners already meet the stage edge, so the largest width has to grow westwards.
    expect(resizeStageCamRect(CAM, 'nw', -5000, BOUNDS).w).toBe(STAGECAM_MAX_W);
  });

  it('keeps the window inside the stage from every corner', () => {
    for (const handle of HUD_RESIZE_HANDLES) {
      const next = resizeStageCamRect(CAM, handle, handle === 'nw' || handle === 'sw' ? -5000 : 5000, BOUNDS);
      expect(next.x).toBeGreaterThanOrEqual(0);
      expect(next.y).toBeGreaterThanOrEqual(0);
      expect(next.x + next.w).toBeLessThanOrEqual(BOUNDS.w);
      expect(next.y + next.h).toBeLessThanOrEqual(BOUNDS.h);
    }
  });
});

describe('every window resizes', () => {
  it('makes the script, inspector, timeline and film windows resizable', () => {
    const app = stripComments(readRepoFile('src/app/ObservatoryApp.tsx'));
    const film = stripComments(readRepoFile('src/ui/FilmPanel.tsx'));
    const cam = stripComments(readRepoFile('src/ui/StageCamPanel.tsx'));
    // Script, Inspector and Timeline are HudPanels; the picture windows carry their own flag.
    expect(app.split('resizable').length - 1).toBe(3);
    expect(app).not.toContain('resizable={!scriptExpanded}');
    expect(film).toContain('resizable');
    expect(cam).toContain('resizable');
  });

  it('gives a resizable window one handle per corner', () => {
    const panel = stripComments(readRepoFile('src/ui/HudPanel.tsx'));
    expect(panel).toContain('HUD_RESIZE_HANDLES.map');
    expect(panel).toContain('data-resize-handle={handle}');
  });
});
