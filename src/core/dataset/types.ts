import type { MacroBlockKind, SubStateKind } from '../script';
import type { StageScore } from '../stage';

/** SceneFlow cue categories, in timeline display order. */
export const CUE_TYPES = ['shot', 'action', 'audio', 'dialogue', 'environment'] as const;
export type CueType = (typeof CUE_TYPES)[number];

/** Canonical part identifiers for the merged Part I + Part II timeline. */
export type PartId = 'P1' | 'P2';

// ---------------------------------------------------------------------------
// Raw source shapes (as vendored under data/source/)
// ---------------------------------------------------------------------------

export interface SourceCue {
  id: string;
  /** NOTE: the SceneFlow field is named `type`, not `category`. */
  type: string;
  selectedText: string;
  startTime: number;
  endTime: number;
  colorClass?: string;
  speaker?: string | null;
  startIndex: number;
  endIndex: number;
}

export interface SourceTimingSetting {
  before?: number;
  after?: number;
}

export interface SourceCueFile {
  youtubeId: string;
  scriptText: string;
  cues: SourceCue[];
  settings?: Record<string, SourceTimingSetting>;
}

export interface SourceScript {
  id: string;
  title: string;
  rawText: string;
}

export interface SourceScriptLibrary {
  scripts: SourceScript[];
  activeScriptId?: string;
}

// ---------------------------------------------------------------------------
// Compiled script model
// ---------------------------------------------------------------------------

export interface ScriptMacroBlock {
  /** e.g. `P1.B1` */
  id: string;
  partId: PartId;
  name: string;
  kind: MacroBlockKind;
  headerLineIndex: number;
  contentStartLine: number;
  contentEndLine: number;
  rawBody: string;
}

export interface ScriptSubState {
  /** Deterministic ID, e.g. `P1.S3.2` */
  id: string;
  partId: PartId;
  macroStateId: string;
  /** 1-based index inside its Macro-State */
  index: number;
  kind: SubStateKind;
  tag?: string;
  raw: string;
  /** Absolute character offsets into the part's normalized `rawText` (end exclusive). */
  start: number;
  end: number;
  cueIds: string[];
  entityIds: string[];
}

export interface ScriptMacroState {
  /** e.g. `P1.S3` */
  id: string;
  partId: PartId;
  index: number;
  lineIndex: number;
  raw: string;
  start: number;
  end: number;
  subStates: ScriptSubState[];
}

export interface ScriptPart {
  partId: PartId;
  title: string;
  sourceScriptId: string;
  /** Normalized (\n) raw text; all offsets in this part index into it. */
  rawText: string;
  macroBlocks: ScriptMacroBlock[];
  macroStates: ScriptMacroState[];
  executionHeaderLineIndex: number;
}

// ---------------------------------------------------------------------------
// Compiled cues
// ---------------------------------------------------------------------------

export interface BoundCue {
  id: string;
  type: CueType;
  speaker: string | null;
  startTime: number;
  endTime: number;
  selectedText: string;
  legacyStartIndex: number;
  legacyEndIndex: number;
  partId: PartId;
  /** Primary (first overlapped) Sub-State. */
  subStateId: string;
  /** Every Sub-State the cue span overlaps, in text order. */
  subStateIds: string[];
  /** Offsets of the cue text inside the primary Sub-State's `raw`. */
  localStart: number;
  localEnd: number;
  crossesSubState: boolean;
  /** Absolute offsets of the bound text inside the part's `rawText`. */
  textStart: number;
  textEnd: number;
  /** StageFlow shots whose window overlaps this cue. */
  shotIds: string[];
  /** Entities named in the cue text (see MENTION_PATTERNS in crossLinks.ts). */
  entityIds: string[];
}

// ---------------------------------------------------------------------------
// Compiled timeline / entity index
// ---------------------------------------------------------------------------

export interface CompiledShot {
  id: string;
  shotNumber: number;
  label: string;
  description: string;
  startSec: number;
  endSec: number;
  /** Entities declared on the shot in the score. */
  entityIds: string[];
  /** Subset declared with `highlighted: true`. */
  highlightedEntityIds: string[];
  cueIds: string[];
  subStateIds: string[];
}

export interface CompiledEntity {
  id: string;
  label: string;
  kind: string;
  /** Cues whose text names this entity. */
  cueIds: string[];
  /** Shots that declare this entity. */
  shotIds: string[];
}

export interface CueTimingSettings {
  general: { before: number; after: number };
  byType: Record<string, { before: number; after: number }>;
}

export interface DatasetStats {
  cueCount: number;
  cueCountByType: Record<CueType, number>;
  cueCountByPart: Record<PartId, number>;
  partCueTimeRange: Record<PartId, { startTime: number; endTime: number }>;
  cueCoverage: { startTime: number; endTime: number };
  macroBlockCount: number;
  macroStateCount: number;
  subStateCount: number;
  shotCount: number;
  entityCount: number;
  cuesCrossingSubStates: number;
  cuesWithoutEntity: number;
}

export interface FofDataset {
  /** Dataset schema version, bumped when the compiled shape changes. */
  version: string;
  film: {
    youtubeId: string;
    durationSec: number;
    aspectRatio: string | number;
  };
  parts: ScriptPart[];
  /** Sorted by `startTime`, then `legacyStartIndex`. */
  cues: BoundCue[];
  /** Verbatim SceneFlow lead/lag settings; the app decides whether to apply them. */
  cueSettings: CueTimingSettings;
  shots: CompiledShot[];
  entities: CompiledEntity[];
  /** Fully normalized StageFlow score (parsed at build time, no runtime YAML). */
  score: StageScore;
  stats: DatasetStats;
}
