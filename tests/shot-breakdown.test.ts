import { describe, expect, it } from 'vitest';
import { computeStageFrame } from '../src/core/stage';
import {
  buildShotBreakdown,
  formatFilmGateLabel,
  formatShotTiming,
  formatSignedVector3D,
  resolveShotTarget,
} from '../src/ui/shotBreakdown';
import { loadScore } from './helpers/loadSources';

const score = loadScore();
const at = (timeSec: number) => computeStageFrame(timeSec, score);

describe('shot breakdown formatters', () => {
  it('signs every component of an offset vector', () => {
    expect(formatSignedVector3D({ x: 0.35, y: -0.02, z: -0.28 })).toBe('Δ [+0.35, -0.02, -0.28]m');
    expect(formatSignedVector3D({ x: 0, y: 0, z: 0 })).toBe('Δ [+0.00, +0.00, +0.00]m');
    expect(formatSignedVector3D()).toBe('Δ [0.00, 0.00, 0.00]m');
  });

  it('names the film gate', () => {
    expect(formatFilmGateLabel(16 / 9)).toBe('16:9 Gate');
    expect(formatFilmGateLabel(2.39)).toBe('2.39:1 Gate');
    expect(formatFilmGateLabel(4 / 3)).toBe('4:3 Gate');
    expect(formatFilmGateLabel(1)).toBe('1:1 Gate');
    expect(formatFilmGateLabel(9 / 16)).toBe('9:16 Gate');
    expect(formatFilmGateLabel(1.85)).toBe('1.85:1 Gate');
    expect(formatFilmGateLabel(0)).toBe('16:9 Gate');
    expect(formatFilmGateLabel(Number.NaN)).toBe('16:9 Gate');
  });

  it('reads shot timing as a start and a duration', () => {
    expect(formatShotTiming(2.417, 5.208)).toBe('Start: 2.4s · Dur: 2.8s');
    expect(formatShotTiming(5, 5)).toBe('Start: 5.0s · Dur: 0.0s');
  });
});

describe('look-at target resolution', () => {
  it('names an entity and its sub-anchor with the score colour', () => {
    expect(resolveShotTarget('mark.chest', score.entities)).toEqual({
      label: 'Mark · chest',
      color: '#38bdf8',
      isEntity: true,
    });
    expect(resolveShotTarget('metronome', score.entities)).toMatchObject({
      label: 'Metronome',
      isEntity: true,
    });
  });

  it('joins several targets and keeps the first entity colour', () => {
    expect(resolveShotTarget(['lamp', 'robert.chest'], score.entities)).toEqual({
      label: "Banker's Lamp + Robert · chest",
      color: '#22c55e',
      isEntity: true,
    });
  });

  it('reads an unknown key, a raw point and a missing target as they are', () => {
    expect(resolveShotTarget('ghost', score.entities)).toEqual({ label: 'ghost', isEntity: false });
    expect(resolveShotTarget({ x: 0, y: 1.65, z: 0 }, score.entities)).toEqual({
      label: '[0.0, 1.6, 0.0]',
      isEntity: false,
    });
    expect(resolveShotTarget(undefined, score.entities, { x: 1, y: 2, z: 3 })).toEqual({
      label: '[1.0, 2.0, 3.0]',
      isEntity: false,
    });
    expect(resolveShotTarget(undefined, score.entities)).toEqual({
      label: 'Center Stage',
      isEntity: false,
    });
    expect(resolveShotTarget([], score.entities)).toEqual({
      label: 'Center Stage',
      isEntity: false,
    });
  });
});

describe('shot breakdown model', () => {
  it('carries every score detail for the active shot', () => {
    expect(buildShotBreakdown(score, at(3))).toEqual({
      shotTag: '#02',
      framing: 'OTS',
      subject: 'Mark — Spikes',
      label: 'OTS Mark — Spikes',
      lensLabel: '85mm',
      apertureLabel: 'f/2.8',
      rigLabel: 'tripod',
      maneuverLabel: 'cut',
      focusShortLabel: 'F 5.7m',
      focusLongLabel: 'Focus 5.72m',
      offsetShortLabel: 'Δ 0.45m',
      offsetVectorLabel: 'Δ [+0.35, -0.02, -0.28]m',
      gateLabel: '16:9 Gate',
      target: { label: 'Mark · chest', color: '#38bdf8', isEntity: true },
      timingLabel: 'Start: 2.4s · Dur: 2.8s',
      description: 'Telephoto OTS past Robert onto Mark stepping in with his notes.',
    });
  });

  it('leaves out the aperture and the offset a deep-focus, unshifted shot does not have', () => {
    const shot = buildShotBreakdown(score, at(1));
    expect(shot.shotTag).toBe('#01');
    expect(shot.framing).toBe('Wide Master');
    expect(shot.subject).toBe('Opening');
    expect(shot.lensLabel).toBe('35mm');
    expect(shot.apertureLabel).toBeNull();
    expect(shot.offsetShortLabel).toBeNull();
    expect(shot.offsetVectorLabel).toBeNull();
    expect(shot.target).toEqual({ label: '[0.0, 1.6, 0.0]', isEntity: false });
    expect(shot.timingLabel).toBe('Start: 0.0s · Dur: 2.4s');
  });

  it('falls back to the score title while no shot is active', () => {
    const shot = buildShotBreakdown(score, { ...at(3), activeShot: null });
    expect(shot.shotTag).toBe('#--');
    expect(shot.label).toBe(score.title);
    expect(shot.subject).toBe('');
    expect(shot.timingLabel).toBeNull();
    expect(shot.description).toBe('');
  });
});
