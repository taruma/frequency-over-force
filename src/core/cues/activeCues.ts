import type { BoundCue, CueTimingSettings, CueType } from '../dataset';

export interface CueQueryOptions {
  /**
   * Apply the SceneFlow per-type lead/lag settings. Off by default: the observatory
   * inspects raw cue windows, and widening them would push cues into the
   * fade-and-title tail (SPEC.md §5.3 item 4).
   */
  applyTimingOffsets?: boolean;
  settings?: CueTimingSettings;
  /** Restrict the result to these categories. */
  types?: readonly CueType[];
}

/** Resolves the effective [start, end] window of a cue, inclusive on both ends. */
export function resolveCueWindow(
  cue: BoundCue,
  options: CueQueryOptions = {},
): { start: number; end: number } {
  if (!options.applyTimingOffsets) {
    return { start: cue.startTime, end: cue.endTime };
  }
  const settings = options.settings;
  const general = settings?.general ?? { before: 0, after: 0 };
  const byType = settings?.byType[cue.type] ?? { before: 0, after: 0 };
  return {
    start: cue.startTime - byType.before - general.before,
    end: cue.endTime + byType.after + general.after,
  };
}

/** True when `t` falls inside the cue's inclusive window. */
export function isCueActiveAt(cue: BoundCue, t: number, options: CueQueryOptions = {}): boolean {
  const { start, end } = resolveCueWindow(cue, options);
  return t >= start && t <= end;
}

/**
 * Every cue active at `t`, in the dataset's canonical order
 * (`startTime`, then legacy text offset) so results are deterministic.
 */
export function findActiveCues(
  cues: readonly BoundCue[],
  t: number,
  options: CueQueryOptions = {},
): BoundCue[] {
  const types = options.types;
  const out: BoundCue[] = [];
  for (let i = 0; i < cues.length; i += 1) {
    const cue = cues[i];
    if (types && !types.includes(cue.type)) continue;
    if (isCueActiveAt(cue, t, options)) out.push(cue);
  }
  return out;
}

export function findActiveCueIds(
  cues: readonly BoundCue[],
  t: number,
  options: CueQueryOptions = {},
): string[] {
  return findActiveCues(cues, t, options).map((cue) => cue.id);
}

/** Distinct Sub-State IDs illuminated by the cues active at `t`, in text order. */
export function findActiveSubStateIds(
  cues: readonly BoundCue[],
  t: number,
  options: CueQueryOptions = {},
): string[] {
  const ids: string[] = [];
  for (const cue of findActiveCues(cues, t, options)) {
    for (const id of cue.subStateIds) {
      if (!ids.includes(id)) ids.push(id);
    }
  }
  return ids;
}

export function filterCuesByTypes(
  cues: readonly BoundCue[],
  types: readonly CueType[],
): BoundCue[] {
  return cues.filter((cue) => types.includes(cue.type));
}
