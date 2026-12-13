import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AppHeader } from '../src/ui/AppHeader';
import type { SettingsMenuProps } from '../src/ui/SettingsMenu';
import { splitShotLabel } from '../src/ui/shotLabel';
import { FOF_DATASET } from '../src/generated';

const EM_DASH = '—';

const SETTINGS: SettingsMenuProps = {
  hudEnabled: true,
  onToggleHud: () => {},
  visibility: { script: true, inspector: true, timeline: true, film: true, stagecam: true },
  onTogglePanel: () => {},
  onShowAll: () => {},
  stageLook: 'blueprint',
  onSetStageLook: () => {},
  figureLook: 'blueprint',
  onSetFigureLook: () => {},
  onResetHud: () => {},
  motionPreference: 'system',
  onSetMotionPreference: () => {},
  status: { clock: 'youtube · paused', activity: '4 cues · 3 sub-states' },
};

function renderHeader(overrides: Record<string, unknown> = {}): string {
  return renderToStaticMarkup(
    <AppHeader
      view="film-diorama"
      onSelectView={() => {}}
      playerError={null}
      settings={SETTINGS}
      {...overrides}
    />,
  );
}

/** The label of the one view button the pill marks as pressed. */
function pressedView(html: string): string | null {
  const pressed = html.split('<button').find((part) => part.includes('aria-pressed="true"'));
  const label = pressed?.match(/>([^<>]+)<\/button>/)?.[1];
  return label ? label.replace(/&amp;/g, '&') : null;
}

/** The markup of the one button carrying this accessible name. */
function buttonByLabel(html: string, label: string): string {
  const at = html.indexOf('aria-label="' + label + '"');
  expect(at).toBeGreaterThan(-1);
  return html.slice(html.lastIndexOf('<button', at), html.indexOf('</button>', at));
}

describe('shot label split', () => {
  it('lifts the framing type out of every compiled shot label', () => {
    const framing = new Set(['Wide Master', 'OTS', 'CU', 'MCU', 'Insert', 'Med-Wide Two-Shot']);
    for (const shot of FOF_DATASET.score.shots) {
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
  it('shows the title alone, with no badge and no eyebrow', () => {
    const html = renderHeader();
    expect(html).toContain('Frequency Over Force');
    expect(html).not.toContain('FoF');
    expect(html).not.toContain('Playback Observatory');
  });

  it('credits the author and links the three profiles in a new tab', () => {
    const html = renderHeader();
    expect(html).toContain('by Taruma Sakti');
    const links = [
      ['Instagram', 'https://instagram.com/tarumainfo'],
      ['X', 'https://x.com/tarumainfo'],
      ['Website', 'https://studio.taruma.my.id'],
    ] as const;
    for (const [label, href] of links) {
      expect(html).toContain(`href="${href}"`);
      expect(html).toContain(`aria-label="${label}"`);
    }
    expect(html.match(/target="_blank"/g)?.length).toBe(3);
    expect(html.match(/rel="noopener noreferrer"/g)?.length).toBe(3);
  });

  it('switches the view from a two-segment pill and no longer reads the shot', () => {
    const html = renderHeader();
    expect(html).toContain('aria-label="View"');
    expect(html).toContain('Film &amp; Diorama');
    expect(html).toContain('>Details<');
    expect(html).not.toContain('data-shot=');
    expect(html).not.toContain('Shot 02/16');
  });

  it('presses exactly the active view', () => {
    expect(pressedView(renderHeader())).toBe('Film & Diorama');
    expect(pressedView(renderHeader({ view: 'details' }))).toBe('Details');
  });

  it('keeps the right zone to the two window toggles, help and settings', () => {
    const html = renderHeader();
    // Two view segments, two window toggles, the help trigger and the settings trigger;
    // the camera view switch belongs to the diorama.
    expect(html.split('<button').length - 1).toBe(6);
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('aria-label="Settings"');
    expect(html).toContain('aria-label="Help"');
    expect(html).toContain('aria-label="Windows"');
    expect(html).not.toContain('Reset HUD');
    expect(html).not.toContain('Camera view');
    expect(html).not.toContain('Free Orbit');
  });

  it('toggles the reference film and the stage camera from the bar', () => {
    const html = renderHeader();
    expect(html).toContain('aria-label="Reference film"');
    expect(html).toContain('aria-label="Stage camera"');
    expect(html).toContain('title="Reference film (V)"');
    expect(html).toContain('title="Stage camera (C)"');
    expect(buttonByLabel(html, 'Reference film')).toContain('aria-pressed="true"');
    expect(buttonByLabel(html, 'Stage camera')).toContain('aria-pressed="true"');
  });

  it('presses a window toggle only while that window is on screen', () => {
    const html = renderHeader({
      settings: { ...SETTINGS, visibility: { ...SETTINGS.visibility, film: false } },
    });
    expect(buttonByLabel(html, 'Reference film')).toContain('aria-pressed="false"');
    expect(buttonByLabel(html, 'Stage camera')).toContain('aria-pressed="true"');
  });

  it('leaves the stage-camera toggle inert in Details, where that window is not mounted', () => {
    const html = renderHeader({ view: 'details' });
    expect(buttonByLabel(html, 'Stage camera')).toContain('aria-disabled="true"');
    expect(buttonByLabel(html, 'Stage camera')).toContain('aria-pressed="false"');
    expect(buttonByLabel(html, 'Reference film')).not.toContain('aria-disabled="true"');
  });

  it('leaves both window toggles inert while the whole HUD is hidden', () => {
    const html = renderHeader({ settings: { ...SETTINGS, hudEnabled: false } });
    for (const label of ['Reference film', 'Stage camera']) {
      expect(buttonByLabel(html, label)).toContain('aria-disabled="true"');
      expect(buttonByLabel(html, label)).toContain('aria-pressed="false"');
    }
  });

  it('separates the three categories and tells help from options', () => {
    const html = renderHeader();
    // The title's own divider plus one hairline between each pair of categories.
    expect(html.match(/bg-border-main/g)?.length).toBe(3);
    expect(html.indexOf('aria-label="Windows"')).toBeLessThan(html.indexOf('aria-label="Help"'));
    const help = buttonByLabel(html, 'Help');
    const settings = buttonByLabel(html, 'Settings');
    // Help is the tinted circle; options is the bar's one filled pill.
    expect(help).toContain('bg-help-bg');
    expect(help).toContain('rounded-full');
    expect(help).not.toContain('bg-btn-primary-bg');
    expect(settings).toContain('bg-btn-primary-bg');
    expect(settings).not.toContain('bg-help-bg');
  });

  it('puts help before settings, and the dialog stays closed', () => {
    const html = renderHeader();
    expect(html.indexOf('aria-label="Help"')).toBeLessThan(html.indexOf('aria-label="Settings"'));
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('role="dialog"');
  });

  it('carries a player error next to the title', () => {
    const html = renderHeader({ playerError: { code: 153, message: 'embed blocked' } });
    expect(html).toContain('player error 153');
  });
});
