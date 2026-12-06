// Port smoke test for the stageflow/stageplay src/core port (read-only reference).
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { computeStageFrame, parseStageScore } from './index';
import type { StageFrame, StageScore } from './types';

const here = dirname(fileURLToPath(import.meta.url));
const yamlPath = resolve(
  here,
  '../../../data/source/stageflow_frequency-over-force.yaml'
);
const rawYaml = readFileSync(yamlPath, 'utf8');

const SAMPLE_TIMES = [0, 12, 34, 68.5];

function loadScore(): StageScore {
  const parsed = parseStageScore(rawYaml, 'frequency-over-force');
  expect(parsed.error).toBeNull();
  expect(parsed.score).not.toBeNull();
  return parsed.score as StageScore;
}

describe('stage core port', () => {
  it('parses the Frequency Over Force score', () => {
    const score = loadScore();

    expect(score.durationSec).toBe(68.5);
    expect(score.shots.length).toBe(16);
    expect(score.entities.length).toBe(12);
    expect(score.blocking?.length).toBe(23);
    expect(score.observerShots?.length).toBe(1);
  });

  it('is stateless: forward and backward evaluation agree', () => {
    const score = loadScore();

    const forward: StageFrame[] = [];
    for (const t of SAMPLE_TIMES) {
      forward.push(computeStageFrame(t, score));
    }

    const backward: StageFrame[] = [];
    for (const t of [...SAMPLE_TIMES].reverse()) {
      backward.unshift(computeStageFrame(t, score));
    }

    expect(backward).toEqual(forward);
    for (let i = 0; i < SAMPLE_TIMES.length; i++) {
      expect(backward[i].timestampSec).toBe(forward[i].timestampSec);
      expect(backward[i].activeShot?.id).toBe(forward[i].activeShot?.id);
      expect(backward[i].entitiesById.get('mark')?.position).toEqual(
        forward[i].entitiesById.get('mark')?.position
      );
    }
  });
});
