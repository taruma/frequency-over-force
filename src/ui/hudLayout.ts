/**
 * HUD layout store: panel rectangles in stage-region pixels, their defaults,
 * clamping and localStorage persistence.
 *
 * The HUD is DOM layered above the WebGL canvas, so moving a panel never
 * resizes or invalidates the 3D stage.
 */

export interface HudRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface HudBounds {
  w: number;
  h: number;
}

export type HudPanelId = 'script' | 'inspector' | 'timeline' | 'film' | 'stagecam';
/** The windows the shared Details arrangement places; the stage camera keeps its own rectangle. */
export type HudLayoutPanelId = 'script' | 'inspector' | 'timeline' | 'film';
export type HudLayout = Record<HudLayoutPanelId, HudRect>;

/** Panels in the order the visibility menu lists them. */
export const HUD_PANEL_IDS: readonly HudPanelId[] = [
  'script',
  'inspector',
  'timeline',
  'film',
  'stagecam',
];

/** The panels the shared layout arranges, in the order it places them. */
export const HUD_LAYOUT_IDS: readonly HudLayoutPanelId[] = [
  'script',
  'inspector',
  'timeline',
  'film',
];

export const HUD_PANEL_LABELS: Readonly<Record<HudPanelId, string>> = {
  script: 'Auteur Script',
  inspector: 'Inspector',
  timeline: 'Timeline',
  film: 'Reference film',
  stagecam: 'Stage camera',
};

/** One-word labels for the compact panel toggles; the full name stays the accessible name. */
export const HUD_PANEL_SHORT_LABELS: Readonly<Record<HudPanelId, string>> = {
  script: 'Script',
  inspector: 'Inspector',
  timeline: 'Timeline',
  film: 'Film',
  stagecam: 'Cam',
};

/** Which panels the user has chosen to display. */
export type HudVisibility = Record<HudPanelId, boolean>;

/**
 * The window opacity slider, in percent. Every window header carries the same
 * slider and the app shell owns one value, so moving any slider moves them all.
 */
export const HUD_OPACITY_MIN = 40;
export const HUD_OPACITY_MAX = 100;
export const HUD_OPACITY_STEP = 10;
export const HUD_OPACITY_DEFAULT = 100;

/** Keeps a slider value inside the offered range. */
export function clampHudOpacity(percent: number): number {
  if (!Number.isFinite(percent)) return HUD_OPACITY_DEFAULT;
  return Math.min(HUD_OPACITY_MAX, Math.max(HUD_OPACITY_MIN, Math.round(percent)));
}

/** Height of every panel's drag title bar, in px. */
export const PANEL_HEADER_H = 32;
/** The film window's title bar is the same header every panel uses. */
export const FILM_TITLE_H = PANEL_HEADER_H;
export const FILM_MIN_W = 240;
export const FILM_MAX_W = 720;

/** The stage camera window is the same kind of picture window, with its own width range. */
export const STAGECAM_MIN_W = 240;
export const STAGECAM_MAX_W = 720;

/** Timeline content is a fixed 200px tall; the panel adds its title bar. */
export const TIMELINE_PANEL_H = 230;

/**
 * Height reserved at the top of the stage for the shot pill, so the default
 * window row starts below it instead of covering it. The collapsed pill is
 * about 62px tall and sits 12px from the top; the rest is clearance.
 */
export const SHOT_PILL_BAND_H = 88;

const EDGE = 16;
const STORAGE_KEY = 'fof-hud-layout-v2';
const VISIBILITY_KEY = 'fof-hud-visibility-v1';
const OPACITY_KEY = 'fof-hud-opacity-v1';

export const PANEL_MIN: Record<HudPanelId, { w: number; h: number }> = {
  script: { w: 280, h: 160 },
  inspector: { w: 260, h: 180 },
  timeline: { w: 420, h: TIMELINE_PANEL_H },
  film: { w: FILM_MIN_W, h: filmHeightFor(FILM_MIN_W) },
  stagecam: { w: STAGECAM_MIN_W, h: stageCamHeightFor(STAGECAM_MIN_W) },
};

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** A 16:9 picture window's height for a given width: the picture plus the title bar. */
export function pictureHeightFor(width: number): number {
  return Math.round((width * 9) / 16) + PANEL_HEADER_H;
}

/** Film window height for a given width: 16:9 picture plus the title bar. */
export function filmHeightFor(width: number): number {
  return Math.round((width * 9) / 16) + FILM_TITLE_H;
}

/** Stage camera window height for a given width: the same 16:9 picture plus the title bar. */
export function stageCamHeightFor(width: number): number {
  return pictureHeightFor(width);
}

/** Which corner a resize handle sits on; the corner opposite it stays anchored. */
export type HudResizeHandle = 'nw' | 'ne' | 'sw' | 'se';

/** Every window resizes from all four corners. */
export const HUD_RESIZE_HANDLES: readonly HudResizeHandle[] = ['nw', 'ne', 'sw', 'se'];

function dragsWest(handle: HudResizeHandle): boolean {
  return handle === 'nw' || handle === 'sw';
}

function dragsNorth(handle: HudResizeHandle): boolean {
  return handle === 'nw' || handle === 'ne';
}

/**
 * Free resize from one corner: the corner under the pointer follows it and the
 * opposite corner stays put. Growth stops at the stage edge the anchored side is
 * pinned to, so a window can never be dragged past the stage.
 */
export function resizeRect(
  origin: HudRect,
  handle: HudResizeHandle,
  dx: number,
  dy: number,
  bounds: HudBounds,
  min: { w: number; h: number },
): HudRect {
  const west = dragsWest(handle);
  const north = dragsNorth(handle);
  const right = origin.x + origin.w;
  const bottom = origin.y + origin.h;
  const maxW = Math.max(min.w, west ? right : bounds.w - origin.x);
  const maxH = Math.max(min.h, north ? bottom : bounds.h - origin.y);
  const w = clamp(west ? origin.w - dx : origin.w + dx, min.w, maxW);
  const h = clamp(north ? origin.h - dy : origin.h + dy, min.h, maxH);
  return {
    x: west ? right - w : origin.x,
    y: north ? bottom - h : origin.y,
    w,
    h,
  };
}

/**
 * Film resize from one corner: the picture stays 16:9 plus the fixed title bar, so
 * the drag is read from its horizontal travel and the opposite corner stays anchored.
 */
function resizePictureRect(
  origin: HudRect,
  handle: HudResizeHandle,
  dx: number,
  bounds: HudBounds,
  minWidth: number,
  maxWidth: number,
): HudRect {
  const west = dragsWest(handle);
  const north = dragsNorth(handle);
  const right = origin.x + origin.w;
  const bottom = origin.y + origin.h;
  const roomW = west ? right : bounds.w - origin.x;
  const roomH = north ? bottom : bounds.h - origin.y;
  const maxWByHeight = Math.round(((roomH - PANEL_HEADER_H) * 16) / 9);
  const allowedMaxW = Math.min(maxWidth, roomW, maxWByHeight);
  const w = clamp(
    west ? origin.w - dx : origin.w + dx,
    minWidth,
    Math.max(minWidth, allowedMaxW),
  );
  const h = pictureHeightFor(w);
  return {
    x: west ? right - w : origin.x,
    y: north ? bottom - h : origin.y,
    w,
    h,
  };
}

export function resizeFilmRect(
  origin: HudRect,
  handle: HudResizeHandle,
  dx: number,
  bounds: HudBounds,
): HudRect {
  return resizePictureRect(origin, handle, dx, bounds, FILM_MIN_W, FILM_MAX_W);
}

export function resizeStageCamRect(
  origin: HudRect,
  handle: HudResizeHandle,
  dx: number,
  bounds: HudBounds,
): HudRect {
  return resizePictureRect(origin, handle, dx, bounds, STAGECAM_MIN_W, STAGECAM_MAX_W);
}

export function clampRect(rect: HudRect, bounds: HudBounds, min: { w: number; h: number }): HudRect {
  const w = clamp(rect.w, min.w, Math.max(min.w, bounds.w - EDGE));
  const h = clamp(rect.h, min.h, Math.max(min.h, bounds.h - EDGE));
  return {
    w,
    h,
    x: clamp(rect.x, 0, Math.max(0, bounds.w - w)),
    y: clamp(rect.y, 0, Math.max(0, bounds.h - h)),
  };
}

export function clampLayout(layout: HudLayout, bounds: HudBounds): HudLayout {
  return {
    script: clampRect(layout.script, bounds, PANEL_MIN.script),
    inspector: clampRect(layout.inspector, bounds, PANEL_MIN.inspector),
    timeline: clampRect(layout.timeline, bounds, PANEL_MIN.timeline),
    film: clampRect(layout.film, bounds, PANEL_MIN.film),
  };
}

/** Script now-line panel grows into the full reader when expanded. */
export function scriptExpandedRect(rect: HudRect, bounds: HudBounds): HudRect {
  return clampRect(
    { ...rect, w: 460, h: Math.min(600, bounds.h - EDGE * 2) },
    bounds,
    PANEL_MIN.script,
  );
}

/**
 * Default arrangement: the film sits top-left with the script beside it, the
 * inspector top-right, and the timeline centred along the bottom edge. The top
 * row starts below the band the shot pill occupies, and shrinks before it can
 * collide with the timeline.
 */
export function createDefaultLayout(bounds: HudBounds): HudLayout {
  const filmW = 320;
  const inspectorW = 320;
  const scriptW = clamp(bounds.w - filmW - inspectorW - EDGE * 4, PANEL_MIN.script.w, 340);
  const timelineW = clamp(bounds.w - filmW - EDGE * 4, PANEL_MIN.timeline.w, 760);
  const timelineY = bounds.h - TIMELINE_PANEL_H - EDGE;
  const topRowH = clamp(timelineY - SHOT_PILL_BAND_H - EDGE, PANEL_MIN.inspector.h, 320);
  const scriptH = clamp(timelineY - SHOT_PILL_BAND_H - EDGE, PANEL_MIN.script.h, 300);
  return clampLayout(
    {
      film: { x: EDGE, y: SHOT_PILL_BAND_H, w: filmW, h: filmHeightFor(filmW) },
      script: { x: EDGE * 2 + filmW, y: SHOT_PILL_BAND_H, w: scriptW, h: scriptH },
      inspector: {
        x: bounds.w - inspectorW - EDGE,
        y: SHOT_PILL_BAND_H,
        w: inspectorW,
        h: topRowH,
      },
      timeline: {
        x: Math.round((bounds.w - timelineW) / 2),
        y: timelineY,
        w: timelineW,
        h: TIMELINE_PANEL_H,
      },
    },
    bounds,
  );
}

function isRect(value: unknown): value is HudRect {
  if (!value || typeof value !== 'object') return false;
  const rect = value as Record<string, unknown>;
  return ['x', 'y', 'w', 'h'].every((key) => typeof rect[key] === 'number' && Number.isFinite(rect[key] as number));
}

export function loadHudLayout(): HudLayout | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Record<HudPanelId, unknown>>;
    const ids: HudLayoutPanelId[] = ['script', 'inspector', 'timeline', 'film'];
    if (!ids.every((id) => isRect(parsed[id]))) return null;
    return parsed as HudLayout;
  } catch {
    return null;
  }
}

export function saveHudLayout(layout: HudLayout): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));
  } catch {
    // Storage can be unavailable (private mode); the layout then lasts for the session.
  }
}

export function clearHudLayout(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage access errors.
  }
}

export function createDefaultVisibility(): HudVisibility {
  return { script: true, inspector: true, timeline: true, film: true, stagecam: true };
}

/** Restores the saved panel choice, falling back to "everything shown". */
export function loadHudVisibility(): HudVisibility {
  const visibility = createDefaultVisibility();
  try {
    const raw = window.localStorage.getItem(VISIBILITY_KEY);
    if (!raw) return visibility;
    const parsed = JSON.parse(raw) as Partial<Record<HudPanelId, unknown>>;
    for (const id of HUD_PANEL_IDS) {
      const value = parsed[id];
      if (typeof value === 'boolean') visibility[id] = value;
    }
    return visibility;
  } catch {
    return visibility;
  }
}

export function saveHudVisibility(visibility: HudVisibility): void {
  try {
    window.localStorage.setItem(VISIBILITY_KEY, JSON.stringify(visibility));
  } catch {
    // Storage can be unavailable (private mode); the choice then lasts for the session.
  }
}

export function clearHudVisibility(): void {
  try {
    window.localStorage.removeItem(VISIBILITY_KEY);
  } catch {
    // Ignore storage access errors.
  }
}

export function createDefaultOpacity(): number {
  return HUD_OPACITY_DEFAULT;
}

/** Restores the saved window opacity, falling back to fully opaque. */
export function loadHudOpacity(): number {
  try {
    const raw = window.localStorage.getItem(OPACITY_KEY);
    if (!raw) return HUD_OPACITY_DEFAULT;
    const value = Number(raw);
    if (!Number.isFinite(value)) return HUD_OPACITY_DEFAULT;
    // Earlier builds stored a fraction (1, 0.8, 0.6, 0.4); the slider stores percent.
    return clampHudOpacity(value <= 1 ? value * 100 : value);
  } catch {
    return HUD_OPACITY_DEFAULT;
  }
}

export function saveHudOpacity(percent: number): void {
  try {
    window.localStorage.setItem(OPACITY_KEY, String(clampHudOpacity(percent)));
  } catch {
    // Storage can be unavailable (private mode); the choice then lasts for the session.
  }
}

/**
 * The film window has a second default in the Film & Diorama view: bottom-left,
 * a quarter of the stage wide. That view keeps its own rectangle, so the two
 * arrangements never drag each other around.
 */
export const FILM_DIORAMA_WIDTH_RATIO = 0.25;
const FILM_DIORAMA_KEY = 'fof-hud-film-diorama-v1';

export function createDefaultFilmDioramaRect(bounds: HudBounds): HudRect {
  const w = clamp(Math.round(bounds.w * FILM_DIORAMA_WIDTH_RATIO), FILM_MIN_W, FILM_MAX_W);
  const h = filmHeightFor(w);
  return clampRect({ x: EDGE, y: bounds.h - h - EDGE, w, h }, bounds, PANEL_MIN.film);
}

/** The saved Film & Diorama film rectangle, or null when it is still the default. */
export function loadFilmDioramaRect(): HudRect | null {
  try {
    const raw = window.localStorage.getItem(FILM_DIORAMA_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    return isRect(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveFilmDioramaRect(rect: HudRect): void {
  try {
    window.localStorage.setItem(FILM_DIORAMA_KEY, JSON.stringify(rect));
  } catch {
    // Storage can be unavailable (private mode); the rectangle then lasts for the session.
  }
}

export function clearFilmDioramaRect(): void {
  try {
    window.localStorage.removeItem(FILM_DIORAMA_KEY);
  } catch {
    // Ignore storage access errors.
  }
}

export function clearHudOpacity(): void {
  try {
    window.localStorage.removeItem(OPACITY_KEY);
  } catch {
    // Ignore storage access errors.
  }
}

/**
 * The stage camera window keeps its own rectangle, the way the film window does in the
 * Film & Diorama view: bottom-right, a quarter of the stage wide, picture at 16:9. It is
 * never part of the shared arrangement, so showing it leaves the Details layout alone.
 */
export const STAGECAM_WIDTH_RATIO = 0.25;
const STAGECAM_KEY = 'fof-hud-stagecam-rect-v1';

export function createDefaultStageCamRect(bounds: HudBounds): HudRect {
  const w = clamp(Math.round(bounds.w * STAGECAM_WIDTH_RATIO), STAGECAM_MIN_W, STAGECAM_MAX_W);
  const h = stageCamHeightFor(w);
  return clampRect(
    { x: bounds.w - w - EDGE, y: bounds.h - h - EDGE, w, h },
    bounds,
    PANEL_MIN.stagecam,
  );
}

/** The saved stage camera rectangle, or null when it is still the default. */
export function loadStageCamRect(): HudRect | null {
  try {
    const raw = window.localStorage.getItem(STAGECAM_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    return isRect(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveStageCamRect(rect: HudRect): void {
  try {
    window.localStorage.setItem(STAGECAM_KEY, JSON.stringify(rect));
  } catch {
    // Storage can be unavailable (private mode); the rectangle then lasts for the session.
  }
}

export function clearStageCamRect(): void {
  try {
    window.localStorage.removeItem(STAGECAM_KEY);
  } catch {
    // Ignore storage access errors.
  }
}
