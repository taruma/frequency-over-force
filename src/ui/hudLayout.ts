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

export type HudPanelId = 'script' | 'inspector' | 'timeline' | 'film';
export type HudLayout = Record<HudPanelId, HudRect>;

/** Panels in the order the visibility menu lists them. */
export const HUD_PANEL_IDS: readonly HudPanelId[] = ['script', 'inspector', 'timeline', 'film'];

export const HUD_PANEL_LABELS: Readonly<Record<HudPanelId, string>> = {
  script: 'Auteur Script',
  inspector: 'Inspector',
  timeline: 'Timeline',
  film: 'Reference film',
};

/** One-word labels for the compact panel toggles; the full name stays the accessible name. */
export const HUD_PANEL_SHORT_LABELS: Readonly<Record<HudPanelId, string>> = {
  script: 'Script',
  inspector: 'Inspector',
  timeline: 'Timeline',
  film: 'Film',
};

/** Which panels the user has chosen to display. */
export type HudVisibility = Record<HudPanelId, boolean>;

/** Whole-panel opacity levels offered by the Panels menu. */
export const HUD_OPACITY_LEVELS: readonly number[] = [1, 0.8, 0.6, 0.4];

/** Height of every panel's drag title bar, in px. */
export const PANEL_HEADER_H = 32;
/** The film window's title bar is the same header every panel uses. */
export const FILM_TITLE_H = PANEL_HEADER_H;
export const FILM_MIN_W = 240;
export const FILM_MAX_W = 720;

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
};

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Film window height for a given width: 16:9 picture plus the title bar. */
export function filmHeightFor(width: number): number {
  return Math.round((width * 9) / 16) + FILM_TITLE_H;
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
    const ids: HudPanelId[] = ['script', 'inspector', 'timeline', 'film'];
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
  return { script: true, inspector: true, timeline: true, film: true };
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
  return HUD_OPACITY_LEVELS[0];
}

/** Restores the saved HUD opacity, falling back to fully opaque. */
export function loadHudOpacity(): number {
  try {
    const raw = window.localStorage.getItem(OPACITY_KEY);
    if (!raw) return createDefaultOpacity();
    const value = Number(raw);
    return HUD_OPACITY_LEVELS.includes(value) ? value : createDefaultOpacity();
  } catch {
    return createDefaultOpacity();
  }
}

export function saveHudOpacity(opacity: number): void {
  try {
    window.localStorage.setItem(OPACITY_KEY, String(opacity));
  } catch {
    // Storage can be unavailable (private mode); the choice then lasts for the session.
  }
}

export function clearHudOpacity(): void {
  try {
    window.localStorage.removeItem(OPACITY_KEY);
  } catch {
    // Ignore storage access errors.
  }
}
