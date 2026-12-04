import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot } from './helpers/loadSources';
import { stripComments } from './helpers/stripTs';

const read = (relativePath: string) =>
  stripComments(readFileSync(resolve(repoRoot, relativePath), 'utf8'));

describe('single-clock discipline (Phase 3 gate)', () => {
  it('drives the playhead from the master clock via requestAnimationFrame only', () => {
    const src = read('src/hooks/usePlayheadLoop.ts');
    expect(src).toContain('requestAnimationFrame');
    expect(src).toContain('getCurrentTime');
    expect(src).not.toMatch(/setInterval|setTimeout/);
  });

  it('keeps the timeline and the transport strip free of independent timers', () => {
    for (const file of ['src/ui/CueTimeline.tsx', 'src/ui/TransportStrip.tsx']) {
      const src = read(file);
      expect(src).not.toMatch(/setInterval|setTimeout|requestAnimationFrame|performance\.now/);
    }
  });

  it('never derives time in the UI layer', () => {
    const files = [
      'src/ui/CueTimeline.tsx',
      'src/ui/ScriptReader.tsx',
      'src/ui/TransportStrip.tsx',
      'src/ui/ShotBreakdownPill.tsx',
    ];
    for (const file of files) {
      const src = read(file);
      expect(src).not.toMatch(/Date\.now|new Date\(/);
    }
  });

  it('resolves active cues from the shared snapshot timestamp', () => {
    const src = read('src/app/ObservatoryApp.tsx');
    expect(src).toContain('findActiveCues');
    expect(src).toContain('snapshot.timestampSec');
  });
});
