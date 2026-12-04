import { useMemo } from 'react';
import type { BoundCue, FofDataset, ScriptMacroState, ScriptPart } from '../core/dataset';
import { MacroStateCard } from './scriptParts';

const EMPTY_SET: ReadonlySet<string> = new Set<string>();

export interface ScriptNowPanelProps {
  dataset: FofDataset;
  activeCueIds: ReadonlySet<string>;
  activeSubStateIds: ReadonlySet<string>;
  highlightSubStateIds?: ReadonlySet<string>;
  onSelectSubState: (subStateId: string) => void;
}

/**
 * Compact script HUD: only the Macro-States that are firing right now, with the
 * active Sub-States illuminated. The full reader stays one click away, so the
 * stage is never buried under the whole script.
 */
export function ScriptNowPanel({
  dataset,
  activeCueIds,
  activeSubStateIds,
  highlightSubStateIds,
  onSelectSubState,
}: ScriptNowPanelProps) {
  const cuesById = useMemo(
    () => new Map<string, BoundCue>(dataset.cues.map((cue) => [cue.id, cue] as const)),
    [dataset.cues],
  );

  const activeMacros = useMemo(() => {
    const found: Array<{ part: ScriptPart; macro: ScriptMacroState }> = [];
    for (const part of dataset.parts) {
      for (const macro of part.macroStates) {
        if (macro.subStates.some((subState) => activeSubStateIds.has(subState.id))) {
          found.push({ part, macro });
        }
      }
    }
    return found;
  }, [dataset.parts, activeSubStateIds]);

  if (activeMacros.length === 0) {
    return (
      <div className="flex h-full items-center justify-center px-4 text-center">
        <p className="text-[11.5px] leading-relaxed text-text-faint">
          No Sub-State is firing — fade &amp; title card (SPEC.md §5.2).
        </p>
      </div>
    );
  }

  return (
    <div className="auteur-pane-scroll h-full space-y-1.5 overflow-y-auto px-2.5 py-2">
      {activeMacros.map(({ part, macro }) => (
        <div key={macro.id} className="space-y-1">
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[10px] font-medium text-text-faint">{macro.id}</span>
            <span className="truncate text-[10px] text-text-faint">
              {part.partId === 'P1' ? 'Part I' : 'Part II'}
            </span>
          </div>
          <MacroStateCard
            macro={macro}
            cuesById={cuesById}
            activeCueIds={activeCueIds}
            activeSubStateIds={activeSubStateIds}
            highlightSubStateIds={highlightSubStateIds ?? EMPTY_SET}
            registerSubState={() => {}}
            onSelectSubState={onSelectSubState}
          />
        </div>
      ))}
    </div>
  );
}
