import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FIGURE_LOOK,
  DEFAULT_STAGE_LOOK,
  FIGURE_LOOKS,
  FIGURE_LOOK_LABELS,
  STAGE_LOOKS,
  STAGE_LOOK_LABELS,
  TEXTURED_FIGURE_IDS,
  TEXTURED_PROP_IDS,
  isFigureLook,
  isStageLook,
  isTexturedFigureEntity,
  isTexturedPropEntity,
  resolveFigureLook,
  resolveStageLook,
  toggleFigureLook,
  toggleStageLook,
} from '../src/stage/textured/stageLook';
import {
  blend2,
  createSeededRandom,
  createTileableNoise2D,
} from '../src/stage/textured/seededRandom';
import { loadScore } from './helpers/loadSources';

describe('stage look selection', () => {
  it('defaults to the blueprint diorama and ignores unknown values', () => {
    expect(DEFAULT_STAGE_LOOK).toBe('blueprint');
    expect(resolveStageLook(undefined)).toBe('blueprint');
    expect(resolveStageLook(null)).toBe('blueprint');
    expect(resolveStageLook('textured')).toBe('textured');
    expect(resolveStageLook('nonsense')).toBe('blueprint');
  });

  it('recognises exactly the two looks', () => {
    expect(STAGE_LOOKS).toEqual(['blueprint', 'textured']);
    expect(isStageLook('blueprint')).toBe(true);
    expect(isStageLook('textured')).toBe(true);
    expect(isStageLook('Textured')).toBe(false);
    expect(STAGE_LOOK_LABELS.textured).toBe('Textured');
  });

  it('toggles back and forth', () => {
    expect(toggleStageLook('blueprint')).toBe('textured');
    expect(toggleStageLook('textured')).toBe('blueprint');
  });

  it('textures every score prop and leaves characters and marks alone', () => {
    const score = loadScore();
    const propIds = score.entities
      .filter((entity) => entity.kind === 'prop')
      .map((entity) => entity.id);

    expect([...TEXTURED_PROP_IDS].sort()).toEqual([...propIds].sort());
    for (const id of TEXTURED_PROP_IDS) {
      expect(isTexturedPropEntity(id)).toBe(true);
    }
    expect(isTexturedPropEntity('mark')).toBe(false);
    expect(isTexturedPropEntity('robert')).toBe(false);
    expect(isTexturedPropEntity('spike_mark_pace')).toBe(false);
  });
});

describe('figure look selection', () => {
  it('defaults to the blueprint mannequins and ignores unknown values', () => {
    expect(DEFAULT_FIGURE_LOOK).toBe('blueprint');
    expect(resolveFigureLook(undefined)).toBe('blueprint');
    expect(resolveFigureLook(null)).toBe('blueprint');
    expect(resolveFigureLook('textured')).toBe('textured');
    expect(resolveFigureLook('nonsense')).toBe('blueprint');
  });

  it('recognises exactly the two looks', () => {
    expect(FIGURE_LOOKS).toEqual(['blueprint', 'textured']);
    expect(isFigureLook('blueprint')).toBe(true);
    expect(isFigureLook('textured')).toBe(true);
    expect(isFigureLook('Textured')).toBe(false);
    expect(FIGURE_LOOK_LABELS.textured).toBe('Textured');
  });

  it('toggles back and forth', () => {
    expect(toggleFigureLook('blueprint')).toBe('textured');
    expect(toggleFigureLook('textured')).toBe('blueprint');
  });

  it('textures every character in the score and nothing else', () => {
    const score = loadScore();
    const characterIds = score.entities
      .filter((entity) => entity.kind === 'character')
      .map((entity) => entity.id);

    expect([...TEXTURED_FIGURE_IDS].sort()).toEqual([...characterIds].sort());
    for (const id of TEXTURED_FIGURE_IDS) {
      expect(isTexturedFigureEntity(id)).toBe(true);
    }
    expect(isTexturedFigureEntity('stage_riser')).toBe(false);
    expect(isTexturedFigureEntity('spike_mark_pace')).toBe(false);
  });
});

describe('procedural texture randomness', () => {
  it('is deterministic per seed and stays inside [0, 1)', () => {
    const a = createSeededRandom(7);
    const b = createSeededRandom(7);
    const c = createSeededRandom(8);
    const seqA = [a(), a(), a(), a()];
    const seqB = [b(), b(), b(), b()];
    const seqC = [c(), c(), c(), c()];

    expect(seqA).toEqual(seqB);
    expect(seqA).not.toEqual(seqC);
    for (const value of seqA) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('produces noise that repeats exactly once per unit', () => {
    const noise = createTileableNoise2D(21, 6, 3);
    const samples: Array<[number, number]> = [
      [0.13, 0.4],
      [0.77, 0.91],
      [0.5, 0.05],
    ];

    for (const [u, v] of samples) {
      const base = noise(u, v);
      expect(noise(u + 1, v)).toBeCloseTo(base, 10);
      expect(noise(u, v + 1)).toBeCloseTo(base, 10);
      expect(noise(u - 1, v - 1)).toBeCloseTo(base, 10);
      expect(base).toBeGreaterThanOrEqual(0);
      expect(base).toBeLessThanOrEqual(1);
    }
  });

  it('blends two samples linearly', () => {
    expect(blend2(0, 1, 0)).toBe(0);
    expect(blend2(0, 1, 1)).toBe(1);
    expect(blend2(0, 1, 0.25)).toBeCloseTo(0.25, 10);
  });
});
