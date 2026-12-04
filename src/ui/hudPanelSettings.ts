/**
 * Per-window settings, kept apart from the shared HUD layout store so one window
 * can change without touching the others or the master HUD opacity.
 *
 * Storage lives here; React state lives in the app shell. `window.localStorage` is
 * only touched inside guarded calls, so the module also loads under node.
 */
import { HUD_OPACITY_LEVELS, HUD_PANEL_IDS, type HudPanelId } from './hudLayout';

/** Opacity steps a single window offers — the same steps as the master HUD opacity. */
export const HUD_PANEL_OPACITY_LEVELS: readonly number[] = HUD_OPACITY_LEVELS;

export interface HudPanelSettings {
  /** Opacity of this window alone; it multiplies with the master HUD opacity. */
  opacity: number;
}

export type HudPanelSettingsMap = Record<HudPanelId, HudPanelSettings>;

const STORAGE_KEY = 'fof-hud-panel-settings-v1';

export function createDefaultPanelSettings(): HudPanelSettingsMap {
  return {
    script: { opacity: 1 },
    inspector: { opacity: 1 },
    timeline: { opacity: 1 },
    film: { opacity: 1 },
  };
}

/** Restores the saved per-window settings, falling back to fully opaque windows. */
export function loadHudPanelSettings(): HudPanelSettingsMap {
  const settings = createDefaultPanelSettings();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return settings;
    const parsed = JSON.parse(raw) as Partial<Record<HudPanelId, { opacity?: unknown }>> | null;
    for (const id of HUD_PANEL_IDS) {
      const value = parsed?.[id]?.opacity;
      if (typeof value === 'number' && HUD_PANEL_OPACITY_LEVELS.includes(value)) {
        settings[id].opacity = value;
      }
    }
    return settings;
  } catch {
    return settings;
  }
}

export function saveHudPanelSettings(settings: HudPanelSettingsMap): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage can be unavailable (private mode); the choice then lasts for the session.
  }
}

export function clearHudPanelSettings(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage access errors.
  }
}

/**
 * Returns a new map with only `id`'s opacity changed; every other window keeps its
 * own settings object, so one window's choice can never leak into another.
 */
export function setHudPanelOpacity(
  settings: HudPanelSettingsMap,
  id: HudPanelId,
  opacity: number,
): HudPanelSettingsMap {
  if (!HUD_PANEL_OPACITY_LEVELS.includes(opacity)) return settings;
  return { ...settings, [id]: { opacity } };
}
