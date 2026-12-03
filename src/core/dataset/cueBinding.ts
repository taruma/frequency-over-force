import type { BoundCue, CueType, PartId, ScriptPart, SourceCueFile } from './types';
import { CUE_TYPES } from './types';

/** Locates the Part I / Part II boundary inside the legacy SceneFlow scriptText. */
export function findLegacyPartBoundary(scriptText: string): number {
  const index = scriptText.search(/PART II/);
  if (index === -1) {
    throw new Error('Legacy cue scriptText has no "PART II" marker; cannot split parts');
  }
  return index;
}

function assertCueType(cueId: string, rawType: string): CueType {
  const match = CUE_TYPES.find((t) => t === rawType);
  if (!match) {
    throw new Error(`Cue ${cueId} has unknown type "${rawType}"`);
  }
  return match;
}

/**
 * Binds every SceneFlow cue to a canonical Sub-State ID.
 *
 * Algorithm (see SPEC.md §3.2):
 *  1. Split cues into parts using the legacy `PART II` character offset.
 *  2. Within a part, walk cues in ascending legacy `startIndex` order and take the
 *     first occurrence of `selectedText` at or after a monotonic cursor. This
 *     resolves the cues whose text appears more than once (Part I and Part II reuse
 *     identical camera language).
 *  3. Map the matched span onto the Sub-State(s) it overlaps.
 *
 * Any cue that cannot be bound throws: this runs at build time, so a binding
 * regression fails the build rather than shipping a partially linked dataset.
 */
export function bindCues(
  cueFile: SourceCueFile,
  parts: ScriptPart[],
  durationSec: number,
): BoundCue[] {
  const boundary = findLegacyPartBoundary(cueFile.scriptText);
  const partsById = new Map(parts.map((p) => [p.partId, p] as const));
  const grouped: Record<PartId, typeof cueFile.cues> = { P1: [], P2: [] };

  for (const cue of cueFile.cues) {
    if (!(cue.startTime <= cue.endTime)) {
      throw new Error(`Cue ${cue.id} has startTime > endTime`);
    }
    if (cue.startTime < 0 || cue.endTime > durationSec) {
      throw new Error(
        `Cue ${cue.id} window [${cue.startTime}, ${cue.endTime}] falls outside [0, ${durationSec}]`,
      );
    }
    if (cue.selectedText.length === 0) {
      throw new Error(`Cue ${cue.id} has empty selectedText`);
    }
    grouped[cue.startIndex < boundary ? 'P1' : 'P2'].push(cue);
  }

  const bound: BoundCue[] = [];

  for (const partId of ['P1', 'P2'] as const) {
    const part = partsById.get(partId);
    if (!part) throw new Error(`Missing compiled part ${partId}`);

    const subStates = part.macroStates.flatMap((m) => m.subStates);
    const ordered = [...grouped[partId]].sort((a, b) => a.startIndex - b.startIndex);
    let cursor = 0;

    for (const cue of ordered) {
      const textStart = part.rawText.indexOf(cue.selectedText, cursor);
      if (textStart === -1) {
        throw new Error(
          `Cue ${cue.id} (${partId}) could not be bound: "${cue.selectedText.slice(0, 60)}" not found at or after offset ${cursor}`,
        );
      }
      cursor = textStart + 1;
      const textEnd = textStart + cue.selectedText.length;

      const hits = subStates.filter((s) => s.start < textEnd && s.end > textStart);
      if (hits.length === 0) {
        throw new Error(
          `Cue ${cue.id} (${partId}) matched at [${textStart}, ${textEnd}) but overlaps no Sub-State`,
        );
      }
      const primary = hits[0];

      bound.push({
        id: cue.id,
        type: assertCueType(cue.id, cue.type),
        speaker: cue.speaker ?? null,
        startTime: cue.startTime,
        endTime: cue.endTime,
        selectedText: cue.selectedText,
        legacyStartIndex: cue.startIndex,
        legacyEndIndex: cue.endIndex,
        partId,
        subStateId: primary.id,
        subStateIds: hits.map((s) => s.id),
        localStart: Math.max(0, textStart - primary.start),
        localEnd: Math.min(primary.end, textEnd) - primary.start,
        crossesSubState: hits.length > 1,
        textStart,
        textEnd,
        shotIds: [],
        entityIds: [],
      });
    }
  }

  return bound.sort((a, b) => a.startTime - b.startTime || a.legacyStartIndex - b.legacyStartIndex);
}
