import { describe, expect, it } from 'vitest';
import { computeStageFrame } from '../src/core/stage';
import { loadScore } from './helpers/loadSources';

const score = loadScore();
const TIMES = [0, 12, 34, 68.5];

describe('score parsing (Phase 1 gate)', () => {
  it('parses the Frequency Over Force score', () => {
    expect(score.durationSec).toBe(68.5);
    expect(score.shots).toHaveLength(16);
    expect(score.entities).toHaveLength(12);
    expect(score.blocking ?? []).toHaveLength(23);
    expect(score.observerShots ?? []).toHaveLength(1);
  });

  it('tiles the film with shot-01..shot-16', () => {
    expect(score.shots[0].startSec).toBe(0);
    expect(score.shots[score.shots.length - 1].endSec).toBe(68.5);
    for (let i = 1; i < score.shots.length; i += 1) {
      expect(score.shots[i].startSec).toBeCloseTo(score.shots[i - 1].endSec, 6);
    }
    expect(score.shots.map((shot) => shot.id)).toEqual(
      Array.from({ length: 16 }, (_, i) => `shot-${String(i + 1).padStart(2, '0')}`),
    );
  });

  it('exposes the 12 expected entities', () => {
    expect(score.entities.map((entity) => entity.id).sort()).toEqual(
      [
        'chalkboard',
        'desk',
        'lamp',
        'mark',
        'metronome',
        'papers',
        'robert',
        'spike_mark_desk',
        'spike_mark_pace',
        'spike_robert_desk',
        'spike_robert_start',
        'stage_riser',
      ].sort(),
    );
  });
});

describe('frame determinism (Phase 1 gate)', () => {
  it('produces identical frames scrubbing forward and backward', () => {
    const forward = TIMES.map((t) => computeStageFrame(t, score));
    const backward = [...TIMES]
      .reverse()
      .map((t) => computeStageFrame(t, score))
      .reverse();
    expect(backward).toEqual(forward);
  });

  it('produces identical frames on repeat evaluation', () => {
    for (const t of TIMES) {
      expect(computeStageFrame(t, score)).toEqual(computeStageFrame(t, score));
    }
  });

  it('clamps outside the film', () => {
    expect(computeStageFrame(-5, score).timestampSec).toBe(0);
    expect(computeStageFrame(999, score).timestampSec).toBe(68.5);
  });

  it('reports the expected active shot', () => {
    expect(computeStageFrame(0, score).activeShot?.id).toBe('shot-01');
    expect(computeStageFrame(30, score).activeShot?.id).toBe('shot-07');
    expect(computeStageFrame(68.5, score).activeShot?.id).toBe('shot-16');
  });

  it('resolves every entity at every sampled time', () => {
    for (const t of TIMES) {
      const frame = computeStageFrame(t, score);
      expect(frame.entitiesList).toHaveLength(12);
      expect(frame.entitiesById.size).toBe(12);
    }
  });
});
