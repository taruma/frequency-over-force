import type { BoundCue } from '../dataset';
import type { ScriptSubState } from '../dataset';

export interface ScriptSegment {
  text: string;
  /** Cue IDs whose span covers this segment (empty for plain text). */
  cueIds: string[];
  /** True when at least one covering cue is active at the queried time. */
  active: boolean;
}

interface Span {
  start: number;
  end: number;
  cueIds: string[];
}

/**
 * Splits a Sub-State's raw text into plain and cue-covered segments.
 *
 * Invariant: concatenating `segment.text` reproduces `subState.raw` exactly, so
 * highlighting can never drop or duplicate script characters.
 */
export function buildSubStateSegments(
  subState: ScriptSubState,
  cuesById: ReadonlyMap<string, BoundCue>,
  activeCueIds: ReadonlySet<string>,
): ScriptSegment[] {
  const spans: Span[] = [];

  for (const cueId of subState.cueIds) {
    const cue = cuesById.get(cueId);
    if (!cue) continue;
    const start = Math.max(0, Math.min(subState.raw.length, cue.localStart));
    const end = Math.max(start, Math.min(subState.raw.length, cue.localEnd));
    if (end <= start) continue;
    spans.push({ start, end, cueIds: [cueId] });
  }

  if (spans.length === 0) {
    return [{ text: subState.raw, cueIds: [], active: false }];
  }

  spans.sort((a, b) => a.start - b.start || a.end - b.end);

  const merged: Span[] = [];
  for (const span of spans) {
    const last = merged[merged.length - 1];
    if (last && span.start <= last.end) {
      last.end = Math.max(last.end, span.end);
      last.cueIds.push(...span.cueIds);
    } else {
      merged.push({ start: span.start, end: span.end, cueIds: [...span.cueIds] });
    }
  }

  const segments: ScriptSegment[] = [];
  let cursor = 0;
  for (const span of merged) {
    if (span.start > cursor) {
      segments.push({ text: subState.raw.slice(cursor, span.start), cueIds: [], active: false });
    }
    segments.push({
      text: subState.raw.slice(span.start, span.end),
      cueIds: span.cueIds,
      active: span.cueIds.some((id) => activeCueIds.has(id)),
    });
    cursor = span.end;
  }
  if (cursor < subState.raw.length) {
    segments.push({ text: subState.raw.slice(cursor), cueIds: [], active: false });
  }
  return segments;
}
