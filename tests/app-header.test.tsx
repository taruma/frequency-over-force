import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AppHeader } from '../src/ui/AppHeader';
import type { SettingsMenuProps } from '../src/ui/SettingsMenu';
import { splitShotLabel } from '../src/ui/shotLabel';
import { FOF_DATASET } from '../src/generated';

const EM_DASH = '—';

const SHOT = FOF_DATASET.score.shots[1]; // shot-02, "OTS Mark — Spikes"

const SETTINGS: SettingsMenuProps = {
  hudEnabled: true,
  onToggleHud: () => {},
  visibility: { script: true, inspector: true, timeline: true, film: true },
  onTogglePanel: () => {},
  onShowAll: () => {},
  opacity: 1,
  onSetOpacity: () => {},
  stageLook: 'blueprint',
  onSetStageLook: () => {},
  figureLook: 'blueprint',
  onSetFigureLook: () => {},
  onResetHud: () => {},
  status: { clock: 'youtube · paused', activity: '4 cues · 3 sub-states' },
};

function renderHeader(overrides: Record<string, unknown> = {}): string {
  return renderToStaticMarkup(
    <AppHeader
      shot={SHOT}
      shotCount={FOF_DATASET.shots.length}
      cameraMode="scripted"
      onSetCameraMode={() => {}}
      playerError={null}
      settings={SETTINGS}
      {...overrides}
    />,
  );
}

describe('shot label split', () => {
  it('lifts the framing type out of every compiled shot label', () => {
    const framing = new Set(['Wide Master', 'OTS', 'CU', 'MCU', 'Insert', 'Med-Wide Two-Shot']);
    for (const shot of FOF_DATASET.shots) {
      const parts = splitShotLabel(shot.label);
      expect(framing.has(parts.type)).toBe(true);
      expect(parts.subject).not.toBe('');
      // The subject is the label's own tail once the type and its separator are removed.
      const tail = shot.label.slice(parts.type.length).trim();
      const expected = tail.startsWith(EM_DASH) ? tail.slice(EM_DASH.length).trim() : tail;
      expect(parts.subject).toBe(expected);
    }
  });

  it('reads the score framing vocabulary as the type', () => {
    expect(splitShotLabel('OTS Mark — Spikes')).toEqual({ type: 'OTS', subject: 'Mark — Spikes' });
    expect(splitShotLabel('CU Robert — Metronome')).toEqual({
      type: 'CU',
      subject: 'Robert — Metronome',
    });
    expect(splitShotLabel('Wide Master — Opening')).toEqual({
      type: 'Wide Master',
      subject: 'Opening',
    });
    expect(splitShotLabel('Med-Wide Two-Shot — Ticking')).toEqual({
      type: 'Med-Wide Two-Shot',
      subject: 'Ticking',
    });
    expect(splitShotLabel('Insert — Metronome & Lamp')).toEqual({
      type: 'Insert',
      subject: 'Metronome & Lamp',
    });
  });

  it('falls back to the em dash, then to the whole label', () => {
    expect(splitShotLabel('Tableau — Fade')).toEqual({ type: 'Tableau', subject: 'Fade' });
    expect(splitShotLabel('Tableau')).toEqual({ type: 'Tableau', subject: '' });
    expect(splitShotLabel('   ')).toEqual({ type: '', subject: '' });
  });
});

describe('app header', () => {
  it('keeps a single settings button instead of a row of toggles', () => {
    const html = renderHeader();
    // Three camera views plus the one settings trigger — nothing else in the bar.
    expect(html.split('<button').length - 1).toBe(4);
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('aria-label="Settings"');
    expect(html).not.toContain('Reset HUD');
  });

  it('shows the active shot as its own detached readout', () => {
    const html = renderHeader();
    expect(html).toContain('data-shot="shot-02"');
    expect(html).toContain('Shot 02/16');
    expect(html).toContain('>OTS<');
    expect(html).toContain('Mark — Spikes');
  });

  it('exposes the camera views as a pressed group, not a tablist', () => {
    const html = renderHeader();
    expect(html).toContain('aria-label="Camera view"');
    expect(html).not.toContain('role="tablist"');
    expect(html.match(/aria-pressed="true"/g)?.length).toBe(1);
  });

  it('carries a player error next to the title', () => {
    const html = renderHeader({ playerError: { code: 153, message: 'embed blocked' } });
    expect(html).toContain('player error 153');
  });
});
