import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFofDataset } from '../src/core/dataset';
import type { SourceCueFile, SourceScriptLibrary } from '../src/core/dataset';
import { parseStageScore } from '../src/core/stage';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (relativePath: string) => readFileSync(resolve(root, relativePath), 'utf8');

const scriptLibrary = JSON.parse(
  read('data/source/scriptflow_frequency-over-force.json'),
) as SourceScriptLibrary;
const cueFile = JSON.parse(read('data/source/sceneflow_frequency-over-force.json')) as SourceCueFile;
const scoreYaml = read('data/source/stageflow_frequency-over-force.yaml');

const parsed = parseStageScore(scoreYaml, 'frequency-over-force');
if (!parsed.score) {
  throw new Error(`Score parse failed: ${parsed.error ?? 'unknown error'}`);
}
if (parsed.warning) {
  console.warn(`[compile] score warning: ${parsed.warning}`);
}

const dataset = buildFofDataset({ scriptLibrary, cueFile, score: parsed.score });

const outDir = resolve(root, 'src/generated');
mkdirSync(outDir, { recursive: true });
const json = `${JSON.stringify(dataset, null, 2)}\n`;
writeFileSync(resolve(outDir, 'fofDataset.json'), json, 'utf8');

// Guard against a silently lossy emit (undefined/functions would vanish in JSON).
const roundTrip = JSON.parse(json) as typeof dataset;
if (roundTrip.score.durationSec !== dataset.score.durationSec) {
  throw new Error('Emitted dataset lost the score duration');
}
if (roundTrip.cues.length !== dataset.cues.length) {
  throw new Error('Emitted dataset lost cues');
}

const { stats } = dataset;
console.log('[compile] Frequency Over Force dataset written to src/generated/fofDataset.json');
console.log(
  `[compile] cues=${stats.cueCount} (P1=${stats.cueCountByPart.P1}, P2=${stats.cueCountByPart.P2}) ` +
    `subStates=${stats.subStateCount} macroStates=${stats.macroStateCount} ` +
    `blocks=${stats.macroBlockCount} shots=${stats.shotCount} entities=${stats.entityCount}`,
);
console.log(
  `[compile] cue coverage ${stats.cueCoverage.startTime}s-${stats.cueCoverage.endTime}s ` +
    `of ${dataset.film.durationSec}s; crossingSubStates=${stats.cuesCrossingSubStates}`,
);
