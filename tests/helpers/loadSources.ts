import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFofDataset } from '../../src/core/dataset';
import type { FofDataset, SourceCueFile, SourceScriptLibrary } from '../../src/core/dataset';
import { parseStageScore } from '../../src/core/stage';
import type { StageScore } from '../../src/core/stage';

export const repoRoot = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..');

const read = (relativePath: string) => readFileSync(resolve(repoRoot, relativePath), 'utf8');

export const scoreYaml = read('data/source/stageflow_frequency-over-force.yaml');
export const scriptLibrary = JSON.parse(
  read('data/source/scriptflow_frequency-over-force.json'),
) as SourceScriptLibrary;
export const cueFile = JSON.parse(read('data/source/sceneflow_frequency-over-force.json')) as SourceCueFile;

export function loadScore(): StageScore {
  const parsed = parseStageScore(scoreYaml, 'frequency-over-force');
  if (!parsed.score) {
    throw new Error(`Score parse failed: ${parsed.error ?? 'unknown error'}`);
  }
  return parsed.score;
}

export function loadDataset(): FofDataset {
  return buildFofDataset({ scriptLibrary, cueFile, score: loadScore() });
}
