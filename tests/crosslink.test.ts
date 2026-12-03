import { describe, expect, it } from 'vitest';
import {
  buildEntityTelemetry,
  cameraSlotOfSubState,
  cueLoopWindow,
  findActiveCuesForEntity,
  findActiveSubStatesForEntity,
  findCuesForEntity,
  findCuesForSubState,
  findShotsForEntity,
  findSubStateById,
  findSubStatesForEntity,
  resolveCueFocus,
  resolveEntityFocus,
} from '../src/core/crosslink';
import { computeStageFrame } from '../src/core/stage';
import { loadDataset, loadScore } from './helpers/loadSources';

const dataset = loadDataset();
const score = loadScore();
const subStateIds = dataset.parts.flatMap((part) =>
  part.macroStates.flatMap((macro) => macro.subStates.map((subState) => subState.id)),
);

describe('entity to cue and script (Phase 4 gate)', () => {
  it('resolves the principal entities in both parts', () => {
    for (const entityId of ['mark', 'robert', 'metronome', 'desk']) {
      const focus = resolveEntityFocus(dataset, entityId);
      expect(focus).not.toBeNull();
      expect(focus?.cues.length).toBeGreaterThan(0);
      expect(focus?.subStates.length).toBeGreaterThan(0);
      expect(findSubStatesForEntity(dataset, entityId).length).toBe(focus?.subStates.length);
      expect(focus?.entity.id).toBe(entityId);
    }
  });

  it('spans Part I and Part II for the lead characters', () => {
    for (const entityId of ['mark', 'robert']) {
      const parts = new Set(findCuesForEntity(dataset, entityId).map((cue) => cue.partId));
      expect(parts.has('P1')).toBe(true);
      expect(parts.has('P2')).toBe(true);
    }
  });

  it('keeps every entity cue link pointing at a real cue and Sub-State', () => {
    for (const entity of dataset.entities) {
      for (const cueId of entity.cueIds) {
        const cue = dataset.cues.find((candidate) => candidate.id === cueId);
        expect(cue).toBeDefined();
        expect(cue?.entityIds).toContain(entity.id);
        for (const subStateId of cue?.subStateIds ?? []) {
          expect(subStateIds).toContain(subStateId);
        }
      }
    }
  });

  it('maps entities to the shots that declare them', () => {
    const metronomeShots = findShotsForEntity(dataset, 'metronome');
    expect(metronomeShots.length).toBeGreaterThan(0);
    expect(metronomeShots.every((shot) => shot.entityIds.includes('metronome'))).toBe(true);
    expect(findShotsForEntity(dataset, 'not-an-entity')).toEqual([]);
  });

  it('narrows to the cues and Sub-States active at a timestamp', () => {
    const active = findActiveCuesForEntity(dataset, 'metronome', 30);
    expect(active.length).toBeGreaterThan(0);
    expect(active.every((cue) => cue.startTime <= 30 && cue.endTime >= 30)).toBe(true);

    const subStates = findActiveSubStatesForEntity(dataset, 'metronome', 30);
    expect(subStates.length).toBeGreaterThan(0);
    expect(findActiveCuesForEntity(dataset, 'metronome', 68.5)).toEqual([]);
  });

  it('returns null for unknown entities', () => {
    expect(resolveEntityFocus(dataset, 'nope')).toBeNull();
    expect(findCuesForEntity(dataset, 'nope')).toEqual([]);
  });
});

describe('cue and Sub-State to 3D (Phase 4 gate)', () => {
  it('resolves a cue to its Sub-States, entities, shots and camera slot', () => {
    const cameraCue = dataset.cues.find((cue) => cue.type === 'shot');
    expect(cameraCue).toBeDefined();
    if (!cameraCue) return;

    const focus = resolveCueFocus(dataset, cameraCue.id);
    expect(focus).not.toBeNull();
    expect(focus?.subStates.length).toBeGreaterThan(0);
    expect(focus?.shotIds.length).toBeGreaterThan(0);
    expect(focus?.cameraSlot).toMatch(/^CAM \d+/);
  });

  it('resolves a non-camera cue without a camera slot', () => {
    const actionCue = dataset.cues.find((cue) => cue.type === 'action');
    expect(actionCue).toBeDefined();
    if (!actionCue) return;
    expect(resolveCueFocus(dataset, actionCue.id)?.cameraSlot).toBeNull();
  });

  it('links every Sub-State back to its cues', () => {
    for (const subStateId of subStateIds) {
      const subState = findSubStateById(dataset, subStateId);
      expect(subState).toBeDefined();
      for (const cueId of subState?.cueIds ?? []) {
        expect(findCuesForSubState(dataset, subStateId).map((cue) => cue.id)).toContain(cueId);
      }
    }
  });

  it('derives a bounded loop window from the cue', () => {
    for (const cue of dataset.cues) {
      const window = cueLoopWindow(cue);
      expect(window.endSec).toBeGreaterThanOrEqual(window.startSec);
      expect(window.startSec).toBeGreaterThanOrEqual(0);
      expect(window.endSec).toBeLessThanOrEqual(dataset.film.durationSec);
    }
  });

  it('reads camera slots only from camera Sub-States', () => {
    const cameraSubState = dataset.parts
      .flatMap((part) => part.macroStates.flatMap((macro) => macro.subStates))
      .find((subState) => subState.kind === 'camera');
    expect(cameraSubState).toBeDefined();
    if (cameraSubState) expect(cameraSlotOfSubState(cameraSubState)).toMatch(/^CAM/);

    const plain = dataset.parts
      .flatMap((part) => part.macroStates.flatMap((macro) => macro.subStates))
      .find((subState) => subState.kind !== 'camera');
    if (plain) expect(cameraSlotOfSubState(plain)).toBeNull();
  });

  it('returns null for unknown cues', () => {
    expect(resolveCueFocus(dataset, 'cue-999')).toBeNull();
  });
});

describe('entity telemetry', () => {
  it('reports blocking and optical state at a timestamp', () => {
    const frame = computeStageFrame(30, score);
    const telemetry = buildEntityTelemetry(dataset, frame, 'metronome');
    expect(telemetry).not.toBeNull();
    expect(telemetry?.entityId).toBe('metronome');
    expect(telemetry?.label).toBe('Metronome');
    expect(telemetry?.position.y).toBeCloseTo(1.22, 6);
    expect(telemetry?.shotId).toBe('shot-07');
    expect(telemetry?.lensMm).toBe(50);
    expect(telemetry?.dofPreset).toBe('deep');
  });

  it('returns null for an unknown entity', () => {
    const frame = computeStageFrame(0, score);
    expect(buildEntityTelemetry(dataset, frame, 'nope')).toBeNull();
  });
});
