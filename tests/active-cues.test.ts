import { describe, expect, it } from 'vitest';
import {
  buildSubStateSegments,
  filterCuesByTypes,
  findActiveCueIds,
  findActiveCues,
  findActiveSubStateIds,
  isCueActiveAt,
  resolveCueWindow,
} from '../src/core/cues';
import type { BoundCue, CueType } from '../src/core/dataset';
import { loadDataset } from './helpers/loadSources';

const dataset = loadDataset();
const cues = dataset.cues;
const cuesById = new Map<string, BoundCue>(cues.map((cue) => [cue.id, cue] as const));
const DURATION = dataset.film.durationSec;
const TAIL_START = 57.98;

describe('cue lookup (Phase 3 gate)', () => {
  it('activates the opening cue at t=0', () => {
    const active = findActiveCues(cues, 0);
    expect(active.length).toBeGreaterThan(0);
    expect(active.some((cue) => cue.id === 'cue-001')).toBe(true);
    expect(active.every((cue) => cue.startTime <= 0 && cue.endTime >= 0)).toBe(true);
  });

  it('treats cue windows as inclusive on both ends', () => {
    const last = cues[cues.length - 1];
    expect(isCueActiveAt(last, last.endTime)).toBe(true);
    expect(isCueActiveAt(last, last.startTime)).toBe(true);
    expect(isCueActiveAt(last, last.endTime + 0.001)).toBe(false);
    expect(isCueActiveAt(last, last.startTime - 0.001)).toBe(false);
  });

  it('resolves overlapping cues at a shared timestamp', () => {
    const active = findActiveCues(cues, 27.28);
    expect(active.length).toBeGreaterThan(3);
    const types = new Set(active.map((cue) => cue.type));
    expect(types.size).toBeGreaterThan(1);
  });

  it('is deterministic at shot cuts', () => {
    const cutTimes = dataset.shots.map((shot) => shot.startSec);
    for (const t of cutTimes) {
      const first = findActiveCueIds(cues, t);
      const second = findActiveCueIds(cues, t);
      expect(second).toEqual(first);
    }
  });

  it('returns an empty set across the whole fade-and-title tail', () => {
    for (let t = TAIL_START + 0.01; t <= DURATION; t += 0.25) {
      expect(findActiveCues(cues, t)).toEqual([]);
    }
    expect(findActiveCues(cues, DURATION)).toEqual([]);
    expect(findActiveCues(cues, 68.5)).toEqual([]);
  });

  it('filters every category deterministically', () => {
    const types: CueType[] = ['shot', 'action', 'audio', 'dialogue', 'environment'];
    for (const type of types) {
      const filtered = filterCuesByTypes(cues, [type]);
      expect(filtered.length).toBe(dataset.stats.cueCountByType[type]);
      expect(filtered.every((cue) => cue.type === type)).toBe(true);
      expect(filterCuesByTypes(cues, [type])).toEqual(filtered);
    }
    expect(filterCuesByTypes(cues, types)).toHaveLength(cues.length);
    expect(findActiveCues(cues, 27.28, { types: ['dialogue'] }).every((c) => c.type === 'dialogue')).toBe(
      true,
    );
  });

  it('widens windows only when timing offsets are requested', () => {
    const dialogue = cues.find((cue) => cue.type === 'dialogue');
    expect(dialogue).toBeDefined();
    if (!dialogue) return;

    const raw = resolveCueWindow(dialogue);
    const offset = resolveCueWindow(dialogue, {
      applyTimingOffsets: true,
      settings: dataset.cueSettings,
    });
    expect(raw).toEqual({ start: dialogue.startTime, end: dialogue.endTime });
    expect(offset.start).toBeLessThan(raw.start);
    expect(offset.end).toBeGreaterThan(raw.end);

    const justBefore = dialogue.startTime - 0.3;
    expect(isCueActiveAt(dialogue, justBefore)).toBe(false);
    expect(
      isCueActiveAt(dialogue, justBefore, {
        applyTimingOffsets: true,
        settings: dataset.cueSettings,
      }),
    ).toBe(true);
  });

  it('illuminates the Sub-States of active cues', () => {
    const ids = findActiveSubStateIds(cues, 0);
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.every((id) => /^P[12]\.S\d+\.\d+$/.test(id))).toBe(true);
    expect(findActiveSubStateIds(cues, 68.5)).toEqual([]);
  });
});

describe('script segment highlighting', () => {
  const subStates = dataset.parts.flatMap((part) =>
    part.macroStates.flatMap((macro) => macro.subStates),
  );

  it('reproduces every Sub-State raw text exactly', () => {
    for (const subState of subStates) {
      const segments = buildSubStateSegments(subState, cuesById, new Set());
      expect(segments.map((segment) => segment.text).join('')).toBe(subState.raw);
    }
  });

  it('marks segments covered by active cues', () => {
    const activeIds = new Set(findActiveCueIds(cues, 0));
    const first = subStates.find((subState) => subState.cueIds.length > 0);
    expect(first).toBeDefined();
    if (!first) return;

    const segments = buildSubStateSegments(first, cuesById, activeIds);
    expect(segments.some((segment) => segment.active)).toBe(true);
    expect(segments.filter((segment) => segment.cueIds.length > 0).length).toBeGreaterThan(0);
  });

  it('produces no active segments when nothing is active', () => {
    const activeIds = new Set(findActiveCueIds(cues, 68.5));
    for (const subState of subStates) {
      const segments = buildSubStateSegments(subState, cuesById, activeIds);
      expect(segments.some((segment) => segment.active)).toBe(false);
    }
  });
});
