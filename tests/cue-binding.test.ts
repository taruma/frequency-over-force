import { describe, expect, it } from 'vitest';
import { findLegacyPartBoundary } from '../src/core/dataset';
import { cueFile, loadDataset } from './helpers/loadSources';

const dataset = loadDataset();
const partsById = new Map(dataset.parts.map((part) => [part.partId, part] as const));
const subStates = dataset.parts.flatMap((part) => part.macroStates.flatMap((m) => m.subStates));
const subStateById = new Map(subStates.map((s) => [s.id, s] as const));

describe('cue binding integrity (Phase 1 gate)', () => {
  it('binds every one of the 108 source cues', () => {
    expect(cueFile.cues).toHaveLength(108);
    expect(dataset.cues).toHaveLength(108);
  });

  it('splits parts at the verified legacy PART II offset', () => {
    expect(findLegacyPartBoundary(cueFile.scriptText)).toBe(6052);
    expect(dataset.stats.cueCountByPart).toEqual({ P1: 52, P2: 56 });
  });

  it('resolves every cue to a valid P1.*/P2.* Sub-State ID', () => {
    for (const cue of dataset.cues) {
      expect(cue.subStateId).toMatch(/^P[12]\.S\d+\.\d+$/);
      expect(cue.subStateIds.length).toBeGreaterThan(0);
      expect(subStateById.has(cue.subStateId)).toBe(true);
      expect(cue.subStateId.startsWith(`${cue.partId}.`)).toBe(true);
      expect(cue.subStateIds[0]).toBe(cue.subStateId);
    }
  });

  it('reproduces selectedText byte-for-byte from the bound span', () => {
    for (const cue of dataset.cues) {
      const part = partsById.get(cue.partId);
      expect(part).toBeDefined();
      expect(part?.rawText.slice(cue.textStart, cue.textEnd)).toBe(cue.selectedText);
    }
  });

  it('keeps local offsets inside the primary Sub-State', () => {
    for (const cue of dataset.cues) {
      const subState = subStateById.get(cue.subStateId);
      expect(subState?.raw.slice(cue.localStart, cue.localEnd)).toBe(cue.selectedText);
    }
  });

  it('never crosses a Sub-State boundary', () => {
    expect(dataset.stats.cuesCrossingSubStates).toBe(0);
    expect(dataset.cues.every((cue) => cue.crossesSubState === false)).toBe(true);
  });

  it('keeps every cue window valid and inside the film', () => {
    for (const cue of dataset.cues) {
      expect(cue.startTime).toBeGreaterThanOrEqual(0);
      expect(cue.startTime).toBeLessThanOrEqual(cue.endTime);
      expect(cue.endTime).toBeLessThanOrEqual(dataset.film.durationSec);
    }
  });

  it('matches the verified cue-type distribution', () => {
    expect(dataset.stats.cueCountByType).toEqual({
      shot: 10,
      action: 60,
      audio: 17,
      dialogue: 19,
      environment: 2,
    });
  });

  it('leaves the fade-and-title tail free of cues', () => {
    expect(dataset.stats.cueCoverage).toEqual({ startTime: 0, endTime: 57.98 });
    expect(dataset.cues.every((cue) => cue.endTime <= 57.98)).toBe(true);
  });

  it('binds text in monotonic order within each part', () => {
    for (const partId of ['P1', 'P2'] as const) {
      const ordered = dataset.cues
        .filter((cue) => cue.partId === partId)
        .sort((a, b) => a.legacyStartIndex - b.legacyStartIndex);
      for (let i = 1; i < ordered.length; i += 1) {
        expect(ordered[i].textStart).toBeGreaterThanOrEqual(ordered[i - 1].textStart);
      }
    }
  });

  it('disambiguates reused camera language across parts', () => {
    const wide = dataset.cues.filter(
      (cue) => cue.selectedText === 'EWS, wide stage center, static axis',
    );
    expect(wide).toHaveLength(3);
    expect(new Set(wide.map((cue) => cue.subStateId)).size).toBe(3);
    expect(new Set(wide.map((cue) => cue.partId)).size).toBe(2);
  });

  it('resolves the 12 ambiguous cues to the correct occurrence', () => {
    const occurrences = (needle: string): number => {
      let count = 0;
      let from = 0;
      for (;;) {
        const at = cueFile.scriptText.indexOf(needle, from);
        if (at === -1) return count;
        count += 1;
        from = at + needle.length;
      }
    };
    const ambiguous = dataset.cues.filter((cue) => occurrences(cue.selectedText) > 1);
    expect(ambiguous).toHaveLength(12);
    expect(new Set(ambiguous.map((cue) => `${cue.legacyStartIndex}:${cue.legacyEndIndex}`)).size).toBe(12);
    for (const cue of ambiguous) {
      expect(cueFile.scriptText.slice(cue.legacyStartIndex, cue.legacyEndIndex)).toBe(cue.selectedText);
    }
  });

  it('keeps the legacy offsets self-consistent', () => {
    for (const cue of dataset.cues) {
      expect(cueFile.scriptText.slice(cue.legacyStartIndex, cue.legacyEndIndex)).toBe(
        cue.selectedText,
      );
    }
  });

  it('links every cue to at least one shot', () => {
    for (const cue of dataset.cues) {
      expect(cue.shotIds.length).toBeGreaterThan(0);
    }
  });

  it('keeps Sub-State back-references consistent', () => {
    for (const subState of subStates) {
      for (const cueId of subState.cueIds) {
        const cue = dataset.cues.find((c) => c.id === cueId);
        expect(cue?.subStateIds).toContain(subState.id);
      }
    }
  });

  it('resolves the principal entities from cue text', () => {
    const byId = new Map(dataset.entities.map((entity) => [entity.id, entity] as const));
    expect(byId.get('mark')?.cueIds.length).toBeGreaterThan(0);
    expect(byId.get('robert')?.cueIds.length).toBeGreaterThan(0);
    expect(byId.get('metronome')?.cueIds.length).toBeGreaterThan(0);
    expect(byId.get('metronome')?.shotIds.length).toBeGreaterThan(0);
  });
});
