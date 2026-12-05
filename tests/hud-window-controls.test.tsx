import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { HudPanel } from '../src/ui/HudPanel';
import type { HudWindowControls } from '../src/ui/HudWindowMenu';
import {
  HUD_PANEL_IDS,
  HUD_PANEL_LABELS,
  createDefaultLayout,
  type HudBounds,
  type HudPanelId,
} from '../src/ui/hudLayout';
import {
  HUD_PANEL_OPACITY_LEVELS,
  clearHudPanelSettings,
  createDefaultPanelSettings,
  loadHudPanelSettings,
  saveHudPanelSettings,
  setHudPanelOpacity,
} from '../src/ui/hudPanelSettings';

const BOUNDS: HudBounds = { w: 1280, h: 672 };
const RECT = createDefaultLayout(BOUNDS).script;
const STORAGE_KEY = 'fof-hud-panel-settings-v1';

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

function controls(id: HudPanelId, opacity = 1): HudWindowControls {
  return {
    label: HUD_PANEL_LABELS[id],
    opacity,
    onSetOpacity: () => {},
    onReset: () => {},
    onClose: () => {},
  };
}

function renderPanel(id: HudPanelId, opacity = 1, hidden = false): string {
  return renderToStaticMarkup(
    <HudPanel
      panelId={id}
      rect={RECT}
      bounds={BOUNDS}
      minWidth={280}
      minHeight={160}
      icon={<span />}
      title={HUD_PANEL_LABELS[id]}
      controls={controls(id, opacity)}
      hidden={hidden}
      onCommit={() => {}}
    >
      <p>body</p>
    </HudPanel>,
  );
}

describe('per-window settings', () => {
  it('starts every window fully opaque and offers the four steps', () => {
    expect(HUD_PANEL_OPACITY_LEVELS).toEqual([1, 0.8, 0.6, 0.4]);
    expect(createDefaultPanelSettings()).toEqual({
      script: { opacity: 1 },
      inspector: { opacity: 1 },
      timeline: { opacity: 1 },
      film: { opacity: 1 },
    });
  });

  it('changes one window without touching the others', () => {
    const before = createDefaultPanelSettings();
    const after = setHudPanelOpacity(before, 'inspector', 0.6);
    expect(after.inspector.opacity).toBe(0.6);
    expect(after.script).toBe(before.script);
    expect(after.timeline).toBe(before.timeline);
    expect(after.film).toBe(before.film);
    expect(before.inspector.opacity).toBe(1);
  });

  it('ignores a level the windows do not offer', () => {
    const before = createDefaultPanelSettings();
    expect(setHudPanelOpacity(before, 'script', 0.33)).toBe(before);
  });

  it('remembers each window on its own and clears back to defaults', () => {
    stubStorage();
    saveHudPanelSettings(setHudPanelOpacity(createDefaultPanelSettings(), 'film', 0.4));
    const loaded = loadHudPanelSettings();
    expect(loaded.film.opacity).toBe(0.4);
    expect(loaded.script.opacity).toBe(1);
    clearHudPanelSettings();
    expect(loadHudPanelSettings()).toEqual(createDefaultPanelSettings());
  });

  it('falls back to defaults for unknown levels and corrupt storage', () => {
    const store = stubStorage();
    store.set(STORAGE_KEY, JSON.stringify({ script: { opacity: 0.33 }, film: { opacity: 'x' } }));
    expect(loadHudPanelSettings()).toEqual(createDefaultPanelSettings());
    store.set(STORAGE_KEY, 'not json');
    expect(loadHudPanelSettings()).toEqual(createDefaultPanelSettings());
  });

  it('loads defaults without a browser', () => {
    expect(loadHudPanelSettings()).toEqual(createDefaultPanelSettings());
  });
});

describe('shared window chrome', () => {
  it('gives every window the same settings and close controls', () => {
    for (const id of HUD_PANEL_IDS) {
      const html = renderPanel(id);
      const label = HUD_PANEL_LABELS[id];
      expect(html.split('aria-haspopup="dialog"').length - 1).toBe(1);
      expect(html).toContain('aria-label="' + label + ' settings"');
      expect(html).toContain('aria-label="Hide ' + label + '"');
    }
  });

  it('renders the window own opacity and hides a hidden window completely', () => {
    expect(renderPanel('script', 0.6)).toContain('opacity:0.6');
    expect(renderPanel('script', 0.6, true)).toContain('opacity:0"');
  });

  it('leaves a window without controls free of chrome', () => {
    const html = renderToStaticMarkup(
      <HudPanel rect={RECT} bounds={BOUNDS} minWidth={280} minHeight={160} title="Bare" onCommit={() => {}}>
        <p>body</p>
      </HudPanel>,
    );
    expect(html).not.toContain('aria-haspopup="dialog"');
    expect(html).not.toContain('Hide ');
  });
});

describe('window slot above', () => {
  function renderWithSlot(hidden = false): string {
    return renderToStaticMarkup(
      <HudPanel
        panelId="timeline"
        rect={RECT}
        bounds={BOUNDS}
        minWidth={280}
        minHeight={160}
        title="With a slot"
        above={<span data-view-row="true">views</span>}
        hidden={hidden}
        onCommit={() => {}}
      >
        <p>body</p>
      </HudPanel>,
    );
  }

  it('docks the slot above the window, outside its clip', () => {
    const html = renderWithSlot();
    expect(html).toContain('data-panel-above="true"');
    expect(html).toContain('bottom-full');
    expect(html).toContain('pointer-events-auto');
  });

  it('stops the slot taking input while the window is hidden', () => {
    const html = renderWithSlot(true);
    expect(html).toContain('data-panel-above="true"');
    expect(html).toContain('pointer-events-none');
    expect(html).toContain('opacity:0"');
  });
});

describe('window resize handles', () => {
  it('gives a resizable window all four corner handles', () => {
    const html = renderToStaticMarkup(
      <HudPanel
        panelId="script"
        rect={RECT}
        bounds={BOUNDS}
        minWidth={280}
        minHeight={160}
        title="Resizable"
        resizable
        onCommit={() => {}}
      >
        <p>body</p>
      </HudPanel>,
    );
    for (const handle of ['nw', 'ne', 'sw', 'se']) {
      expect(html).toContain('data-resize-handle="' + handle + '"');
    }
  });

  it('renders no handle on a window that does not resize', () => {
    expect(renderPanel('script')).not.toContain('data-resize-handle');
  });
});
