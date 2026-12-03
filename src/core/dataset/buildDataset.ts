import type { StageScore } from '../stage';
import { bindCues } from './cueBinding';
import { buildShots, linkAll } from './crossLinks';
import { buildScriptPart } from './scriptModel';
import type {
  CueTimingSettings,
  CueType,
  DatasetStats,
  FofDataset,
  PartId,
  ScriptPart,
  SourceCueFile,
  SourceScriptLibrary,
} from './types';
import { CUE_TYPES } from './types';

export const DATASET_VERSION = '1.0.0';

export interface BuildInputs {
  scriptLibrary: SourceScriptLibrary;
  cueFile: SourceCueFile;
  /** Already-parsed score; the caller owns YAML parsing. */
  score: StageScore;
}

function pickPart(library: SourceScriptLibrary, partId: PartId) {
  const suffix = partId === 'P1' ? /Part\s*1\s*$/i : /Part\s*2\s*$/i;
  const matches = library.scripts.filter((script) => suffix.test(script.title.trim()));
  if (matches.length !== 1) {
    throw new Error(
      `Expected exactly one script titled "... Part ${partId === 'P1' ? '1' : '2'}", found ${matches.length}`,
    );
  }
  return matches[0];
}

function extractYouTubeId(value: string): string {
  const match = /[?&]v=([\w-]{6,})/.exec(value) ?? /youtu\.be\/([\w-]{6,})/.exec(value);
  if (!match) throw new Error(`Could not extract a YouTube ID from "${value}"`);
  return match[1];
}

function readTimingSettings(cueFile: SourceCueFile): CueTimingSettings {
  const general = cueFile.settings?.general ?? {};
  const byType: CueTimingSettings['byType'] = {};
  for (const [key, value] of Object.entries(cueFile.settings ?? {})) {
    if (key === 'general') continue;
    byType[key] = { before: value.before ?? 0, after: value.after ?? 0 };
  }
  return {
    general: { before: general.before ?? 0, after: general.after ?? 0 },
    byType,
  };
}

/**
 * Compiles the three vendored source files into one cross-linked, pre-sorted dataset.
 * Pure: no I/O, no browser APIs. Throws on any binding or invariant failure so the
 * build step cannot emit a partially linked dataset.
 */
export function buildFofDataset(inputs: BuildInputs): FofDataset {
  const { scriptLibrary, cueFile, score } = inputs;

  const parts: ScriptPart[] = [
    buildScriptPart('P1', pickPart(scriptLibrary, 'P1')),
    buildScriptPart('P2', pickPart(scriptLibrary, 'P2')),
  ];

  const durationSec = score.durationSec;
  const cues = bindCues(cueFile, parts, durationSec);
  const shots = buildShots(score);
  const { shots: linkedShots, entities } = linkAll(cues, shots, score);

  // Sub-State ← cue back-references.
  const subStateById = new Map(
    parts.flatMap((part) => part.macroStates.flatMap((m) => m.subStates)).map((s) => [s.id, s] as const),
  );
  for (const cue of cues) {
    for (const id of cue.subStateIds) {
      const subState = subStateById.get(id);
      if (!subState) throw new Error(`Cue ${cue.id} references unknown Sub-State ${id}`);
      subState.cueIds.push(cue.id);
    }
  }
  for (const subState of subStateById.values()) {
    subState.entityIds = [
      ...new Set(
        subState.cueIds.flatMap((cueId) => cues.find((c) => c.id === cueId)?.entityIds ?? []),
      ),
    ];
  }

  const cueCountByType = Object.fromEntries(CUE_TYPES.map((t) => [t, 0])) as Record<CueType, number>;
  const cueCountByPart: Record<PartId, number> = { P1: 0, P2: 0 };
  const partCueTimeRange: DatasetStats['partCueTimeRange'] = {
    P1: { startTime: Infinity, endTime: -Infinity },
    P2: { startTime: Infinity, endTime: -Infinity },
  };

  for (const cue of cues) {
    cueCountByType[cue.type] += 1;
    cueCountByPart[cue.partId] += 1;
    const range = partCueTimeRange[cue.partId];
    range.startTime = Math.min(range.startTime, cue.startTime);
    range.endTime = Math.max(range.endTime, cue.endTime);
  }

  const stats: DatasetStats = {
    cueCount: cues.length,
    cueCountByType,
    cueCountByPart,
    partCueTimeRange,
    cueCoverage: {
      startTime: Math.min(...cues.map((c) => c.startTime)),
      endTime: Math.max(...cues.map((c) => c.endTime)),
    },
    macroBlockCount: parts.reduce((n, p) => n + p.macroBlocks.length, 0),
    macroStateCount: parts.reduce((n, p) => n + p.macroStates.length, 0),
    subStateCount: subStateById.size,
    shotCount: linkedShots.length,
    entityCount: entities.length,
    cuesCrossingSubStates: cues.filter((c) => c.crossesSubState).length,
    cuesWithoutEntity: cues.filter((c) => c.entityIds.length === 0).length,
  };

  return {
    version: DATASET_VERSION,
    film: {
      youtubeId: extractYouTubeId(cueFile.youtubeId),
      durationSec,
      aspectRatio: score.aspectRatio,
    },
    parts,
    cues,
    cueSettings: readTimingSettings(cueFile),
    shots: linkedShots,
    entities,
    score,
    stats,
  };
}
