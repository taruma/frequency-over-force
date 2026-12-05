import { useState } from 'react';
import { buildSubStateSegments, type ScriptSegment } from '../core/cues';
import type {
  BoundCue,
  ScriptMacroBlock,
  ScriptMacroState,
  ScriptSubState,
} from '../core/dataset';
import { ChevronDownIcon, ChevronRightIcon } from './icons';
import { UI_TOKENS } from './tokens';

/** ScriptFlow Macro-Block phase badges, keyed by canonical block kind. */
const MACRO_BLOCK_PHASE: Record<string, string> = {
  INTENT: 'auteur-phase-intent',
  LOGIC: 'auteur-phase-logic',
  AESTHETIC: 'auteur-phase-aesthetic',
  OPENING: 'auteur-phase-opening',
  'CONTINUITY PROTOCOL': 'auteur-phase-continuity',
  EXECUTION: 'auteur-phase-execution',
};

const MACRO_BLOCK_CAPTION: Record<string, string> = {
  INTENT: 'Intent',
  LOGIC: 'Logic',
  AESTHETIC: 'Aesthetic',
  OPENING: 'Opening',
  'CONTINUITY PROTOCOL': 'Continuity protocol',
  EXECUTION: 'Execution',
};

/** Inline v0.4.0 syntax token for a Sub-State tag such as [CAM 01] or [ACT]. */
function tagTokenClass(tag: string): string {
  if (tag.startsWith('CAM')) return 'auteur-tok-cam';
  if (tag === 'BLOCK') return 'auteur-tok-tag';
  if (tag === 'ACT') return 'auteur-tok-text';
  if (tag.startsWith('STATE')) return 'auteur-tok-score';
  return 'auteur-tok-tag';
}

export function CollapsibleBlock({ block }: { block: ScriptMacroBlock }) {
  const [open, setOpen] = useState(false);
  const phaseClass = MACRO_BLOCK_PHASE[block.kind] ?? 'auteur-phase-slate';
  const caption = MACRO_BLOCK_CAPTION[block.kind] ?? '';
  return (
    <div className="rounded-lg border border-border-main bg-surface">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className={
          'flex w-full items-center gap-1.5 px-2.5 py-1.5 text-left ' +
          UI_TOKENS.motion.colors +
          ' hover:bg-surface-subtle'
        }
      >
        <span className="shrink-0 text-text-faint">
          {open ? (
            <ChevronDownIcon className="h-3.5 w-3.5" />
          ) : (
            <ChevronRightIcon className="h-3.5 w-3.5" />
          )}
        </span>
        <span className={UI_TOKENS.chip.phaseBadge + ' ' + phaseClass}>[{block.name}]</span>
        {caption && <span className="truncate text-xs text-text-faint">{caption}</span>}
      </button>
      {open && (
        <div className="border-t border-border-subtle px-3 py-2">
          <pre className="whitespace-pre-wrap break-words font-script auteur-script-size leading-[1.5] text-text-muted">
            {block.rawBody}
          </pre>
        </div>
      )}
    </div>
  );
}

export interface SubStateRowProps {
  subState: ScriptSubState;
  isLead: boolean;
  isActive: boolean;
  isHighlighted: boolean;
  segments: ScriptSegment[];
  registerSubState: (id: string, el: HTMLElement | null) => void;
  onSelectSubState: (id: string) => void;
}

export function SubStateRow({
  subState,
  isLead,
  isActive,
  isHighlighted,
  segments,
  registerSubState,
  onSelectSubState,
}: SubStateRowProps) {
  const shortId = subState.id.split('.').slice(1).join('.');
  const rowClass =
    'group/step relative flex cursor-pointer items-start gap-1.5 rounded px-1.5 py-1 ' +
    UI_TOKENS.motion.colors +
    ' ' +
    (isActive ? 'obs-substate-active' : 'hover:bg-surface-subtle') +
    (isHighlighted ? ' ring-1 ring-[var(--tok-continuity)]' : '');

  return (
    <div
      ref={(el) => registerSubState(subState.id, el)}
      data-sub-state={subState.id}
      role="button"
      tabIndex={0}
      onClick={() => onSelectSubState(subState.id)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelectSubState(subState.id);
        }
      }}
      className={rowClass}
    >
      {!isLead && (
        <span
          aria-hidden="true"
          className="auteur-tok-arrow mt-arrow-nudge shrink-0 select-none text-normal font-bold opacity-85"
        >
          ↳
        </span>
      )}
      <span
        aria-hidden="true"
        className="mt-id-gutter shrink-0 select-none font-mono text-mini font-medium tabular-nums leading-[1.35] text-text-faint group-hover/step:text-text-muted"
      >
        {shortId}
      </span>
      <p
        className={
          'min-w-0 flex-1 font-script auteur-script-size leading-[1.5] ' +
          (isActive ? 'text-text-main' : 'text-text-body')
        }
      >
        {subState.tag && (
          <span
            className={
              tagTokenClass(subState.tag) +
              ' mr-1.5 inline-flex items-center rounded px-1 align-baseline font-mono text-mini font-semibold leading-[1.4]'
            }
          >
            [{subState.tag}]
          </span>
        )}
        {segments.map((segment, i) =>
          segment.cueIds.length > 0 ? (
            <span
              key={i}
              className={
                segment.active
                  ? 'auteur-source-match-active px-0.5'
                  : 'underline decoration-[var(--source-match-border)] decoration-dotted underline-offset-3'
              }
            >
              {segment.text}
            </span>
          ) : (
            <span key={i}>{segment.text}</span>
          ),
        )}
      </p>
    </div>
  );
}

export interface MacroStateCardProps {
  macro: ScriptMacroState;
  cuesById: ReadonlyMap<string, BoundCue>;
  activeCueIds: ReadonlySet<string>;
  activeSubStateIds: ReadonlySet<string>;
  highlightSubStateIds: ReadonlySet<string>;
  registerSubState: (id: string, el: HTMLElement | null) => void;
  onSelectSubState: (id: string) => void;
}

export function MacroStateCard({
  macro,
  cuesById,
  activeCueIds,
  activeSubStateIds,
  highlightSubStateIds,
  registerSubState,
  onSelectSubState,
}: MacroStateCardProps) {
  const lead = macro.subStates[0];
  const tail = macro.subStates.slice(1);
  const isMacroActive = macro.subStates.some((subState) => activeSubStateIds.has(subState.id));

  const renderRow = (subState: ScriptSubState, isLead: boolean) => (
    <SubStateRow
      key={subState.id}
      subState={subState}
      isLead={isLead}
      isActive={activeSubStateIds.has(subState.id)}
      isHighlighted={highlightSubStateIds.has(subState.id)}
      segments={buildSubStateSegments(subState, cuesById, activeCueIds)}
      registerSubState={registerSubState}
      onSelectSubState={onSelectSubState}
    />
  );

  return (
    <div className="group/beat grid grid-cols-[30px_minmax(0,1fr)] items-start gap-1.5">
      <span
        aria-hidden="true"
        className={
          'mt-1.5 inline-flex justify-center rounded px-1 py-0.5 font-mono text-normal font-medium tabular-nums ' +
          UI_TOKENS.motion.colors +
          ' ' +
          (isMacroActive
            ? 'bg-[var(--source-match-bg)] text-text-main'
            : 'bg-app text-text-faint group-hover/beat:text-text-muted')
        }
      >
        S{macro.index}
      </span>

      <div
        className={
          'min-w-0 rounded-lg border px-1.5 py-1 ' +
          UI_TOKENS.motion.colors +
          ' ' +
          (isMacroActive
            ? 'border-[var(--source-match-active-border)] bg-surface shadow-raised'
            : 'border-border-control bg-surface hover:border-text-main')
        }
      >
        {lead && renderRow(lead, true)}
        {tail.length > 0 && (
          <div className="auteur-waterfall-rail mt-1 ml-4 space-y-0.5 pl-2">
            {tail.map((subState) => renderRow(subState, false))}
          </div>
        )}
      </div>
    </div>
  );
}

