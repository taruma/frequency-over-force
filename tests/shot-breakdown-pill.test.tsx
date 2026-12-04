import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { computeStageFrame } from '../src/core/stage';
import { ShotBreakdownPill } from '../src/ui/ShotBreakdownPill';
import { loadScore } from './helpers/loadSources';

const score = loadScore();
const frame = computeStageFrame(3, score); // shot-02, the 85mm OTS onto Mark

function renderPill(expanded = false): string {
  return renderToStaticMarkup(
    <ShotBreakdownPill score={score} frame={frame} defaultExpanded={expanded} />,
  );
}

describe('shot breakdown pill', () => {
  it('starts collapsed with the shot number, its label and one line of lens tokens', () => {
    const html = renderPill();
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('#02');
    expect(html).toContain('>OTS<');
    expect(html).toContain('Mark — Spikes');
    expect(html).toContain('>85mm<');
    expect(html).toContain('>f/2.8<');
    expect(html).toContain('>tripod<');
    expect(html).toContain('>F 5.7m<');
    expect(html).toContain('>Δ 0.45m<');
    // The score details stay behind the toggle.
    expect(html).not.toContain('Prime');
    expect(html).not.toContain('Focus 5.72m');
    expect(html).not.toContain('Telephoto OTS');
  });

  it('expands into the optics row, the tracking row and the staging note', () => {
    const html = renderPill(true);
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('85mm Prime · f/2.8 · 16:9 Gate');
    expect(html).toContain('tripod · cut');
    expect(html).toContain('Focus 5.72m');
    expect(html).toContain('Mark · chest');
    expect(html).toContain('Δ [+0.35, -0.02, -0.28]m');
    expect(html).toContain('Start: 2.4s · Dur: 2.8s');
    expect(html).toContain('Telephoto OTS past Robert onto Mark stepping in with his notes.');
  });

  it('marks the look-at target with the entity colour', () => {
    expect(renderPill(true)).toContain('background-color:#38bdf8');
  });

  it('falls back to the score title while no shot is active', () => {
    const html = renderToStaticMarkup(
      <ShotBreakdownPill score={score} frame={{ ...frame, activeShot: null }} />,
    );
    expect(html).toContain('#--');
    expect(html).toContain('Frequency Over Force');
  });
});
