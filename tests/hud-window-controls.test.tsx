import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { HudPanel } from '../src/ui/HudPanel';
import {
  HUD_OPACITY_MAX,
  HUD_OPACITY_MIN,
  HUD_OPACITY_STEP,
  HUD_PANEL_IDS,
  HUD_PANEL_LABELS,
  createDefaultLayout,
  type HudBounds,
  type HudPanelId,
} from '../src/ui/hudLayout';

const BOUNDS: HudBounds = { w: 1280, h: 672 };
const RECT = createDefaultLayout(BOUNDS).script;

function renderPanel(id: HudPanelId, overrides: Record<string, unknown> = {}): string {
  return renderToStaticMarkup(
    <HudPanel
      panelId={id}
      rect={RECT}
      bounds={BOUNDS}
      minWidth={280}
      minHeight={160}
      icon={<span />}
      title={HUD_PANEL_LABELS[id]}
      opacity={80}
      onOpacityChange={() => {}}
      onReset={() => {}}
      onClose={() => {}}
      onCommit={() => {}}
      {...overrides}
    >
      <p>body</p>
    </HudPanel>,
  );
}

describe('shared window chrome', () => {
  it('gives every window the opacity slider, reset and hide', () => {
    for (const id of HUD_PANEL_IDS) {
      const html = renderPanel(id);
      const label = HUD_PANEL_LABELS[id];
      expect(html).toContain('aria-label="' + label + ' opacity"');
      expect(html).toContain('aria-label="Reset ' + label + '"');
      expect(html).toContain('aria-label="Hide ' + label + '"');
    }
  });

  it('offers opacity as one slider instead of a settings menu', () => {
    const html = renderPanel('script');
    expect(html).toContain('type="range"');
    expect(html).toContain('min="' + HUD_OPACITY_MIN + '"');
    expect(html).toContain('max="' + HUD_OPACITY_MAX + '"');
    expect(html).toContain('step="' + HUD_OPACITY_STEP + '"');
    expect(html).toContain('value="80"');
    expect(html).toContain('aria-valuetext="80%"');
    expect(html).not.toContain('aria-haspopup="dialog"');
    expect(html).not.toContain('settings');
  });

  it('shows the same slider value on every window', () => {
    for (const id of HUD_PANEL_IDS) {
      expect(renderPanel(id, { opacity: 60 })).toContain('value="60"');
    }
  });

  it('leaves a window without chrome free of controls', () => {
    const html = renderToStaticMarkup(
      <HudPanel
        rect={RECT}
        bounds={BOUNDS}
        minWidth={280}
        minHeight={160}
        title="Bare"
        onCommit={() => {}}
      >
        <p>body</p>
      </HudPanel>,
    );
    expect(html).not.toContain('type="range"');
    expect(html).not.toContain('Hide ');
  });

  it('hides a hidden window completely', () => {
    expect(renderPanel('script', { hidden: true })).toContain('opacity:0"');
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
