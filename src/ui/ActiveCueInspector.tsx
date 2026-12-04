import { useMemo } from 'react';
import type { BoundCue, CueType, FofDataset } from '../core/dataset';
import { getPickableEntityLabels } from '../stage/pickableEntities';
import type { EntityTelemetry } from '../core/crosslink';
import type { ScriptSubState } from '../core/dataset';
import { CrosshairIcon, PlayIcon, RepeatIcon } from './icons';
import { UI_TOKENS } from './tokens';

function fmt(seconds: number): string {
  return seconds.toFixed(2) + 's';
}

function cueBadgeClass(type: CueType): string {
  return 'obs-cue-badge obs-cue-' + type + ' rounded px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-tight';
}

export interface ActiveCueInspectorProps {
  dataset: FofDataset;
  timestampSec: number;
  activeCues: BoundCue[];
  selectedEntityId: string | null;
  selectedEntityCues: BoundCue[];
  selectedEntitySubStates: ScriptSubState[];
  telemetry: EntityTelemetry | null;
  loopCueId: string | null;
  onPlayCue: (cue: BoundCue) => void;
  onLoopCue: (cue: BoundCue) => void;
  onClearLoop: () => void;
  onFocusEntity: (entityId: string) => void;
  onClearEntity: () => void;
}

export function ActiveCueInspector({
  dataset,
  timestampSec,
  activeCues,
  selectedEntityId,
  selectedEntityCues,
  selectedEntitySubStates,
  telemetry,
  loopCueId,
  onPlayCue,
  onLoopCue,
  onClearLoop,
  onFocusEntity,
  onClearEntity,
}: ActiveCueInspectorProps) {
  const pickableLabels = useMemo(
    () => getPickableEntityLabels(dataset.score),
    [dataset.score],
  );
  const pickHint =
    pickableLabels.length > 0
      ? `Click ${pickableLabels.join(', ')} or the stage camera in the 3D stage. Double-click to frame it.`
      : 'Click the stage camera in the 3D stage.';

  return (
    <div className="auteur-pane-scroll flex h-full min-h-0 flex-col overflow-y-auto">
      <section className="border-b border-border-subtle px-3 py-2.5">
        <header className="mb-2 flex items-center justify-between gap-2">
          <span className={UI_TOKENS.layout.sectionTitle}>Active cues</span>
          <span className={UI_TOKENS.chip.mono}>{fmt(timestampSec)}</span>
        </header>

        {activeCues.length === 0 ? (
          <p className="text-[11px] leading-relaxed text-text-faint">
            No cues active — fade &amp; title card (SPEC.md §5.2).
          </p>
        ) : (
          <ul className="space-y-1.5">
            {activeCues.map((cue) => (
              <li key={cue.id} className="rounded-lg border border-border-main bg-surface-subtle px-2.5 py-2">
                <div className="flex items-center gap-1.5">
                  <span className={cueBadgeClass(cue.type)}>{cue.type}</span>
                  <span className="font-mono text-[10px] tabular-nums text-text-faint">
                    {fmt(cue.startTime)}–{fmt(cue.endTime)}
                  </span>
                  <span className="ml-auto font-mono text-[10px] text-text-faint">
                    {cue.subStateId}
                  </span>
                </div>
                <p className="mt-1.5 line-clamp-3 font-script text-[12.5px] leading-[1.45] text-text-body">
                  {cue.selectedText}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onPlayCue(cue)}
                    className={UI_TOKENS.button.miniPill}
                  >
                    <PlayIcon className="h-2.5 w-2.5" />
                    Play
                  </button>
                  <button
                    type="button"
                    onClick={() => onLoopCue(cue)}
                    className={
                      loopCueId === cue.id
                        ? UI_TOKENS.button.miniPillActive
                        : UI_TOKENS.button.miniPill
                    }
                  >
                    <RepeatIcon className="h-2.5 w-2.5" />
                    {loopCueId === cue.id ? 'Looping' : 'Loop'}
                  </button>
                  {cue.entityIds.length > 0 && (
                    <span className="ml-auto flex flex-wrap justify-end gap-1">
                      {cue.entityIds.map((entityId) => (
                        <span key={entityId} className={UI_TOKENS.chip.mono}>
                          {entityId}
                        </span>
                      ))}
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        {loopCueId && (
          <button
            type="button"
            onClick={onClearLoop}
            className={UI_TOKENS.button.secondary + ' mt-2 w-full'}
          >
            Stop looping {loopCueId}
          </button>
        )}
      </section>

      <section className="border-b border-border-subtle px-3 py-2.5">
        <header className="mb-2 flex items-center justify-between gap-2">
          <span className={UI_TOKENS.layout.sectionTitle}>Stage camera</span>
          {telemetry?.shotId && <span className={UI_TOKENS.chip.mono}>{telemetry.shotId}</span>}
        </header>
        {telemetry ? (
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 font-mono text-[10.5px]">
            <dt className="text-text-faint">shot</dt>
            <dd className="truncate text-text-body">{telemetry.shotLabel ?? '—'}</dd>
            <dt className="text-text-faint">lens</dt>
            <dd className="text-text-body">{telemetry.lensMm}mm</dd>
            <dt className="text-text-faint">dof</dt>
            <dd className="text-text-body">
              {telemetry.dofPreset} · f/
              {Number.isFinite(telemetry.apertureFStop) ? telemetry.apertureFStop : '—'}
            </dd>
            <dt className="text-text-faint">focus</dt>
            <dd className="text-text-body">{telemetry.focusDistanceM.toFixed(2)}m</dd>
          </dl>
        ) : (
          <p className="text-[11px] leading-relaxed text-text-faint">
            Select an entity to see its shot and optics.
          </p>
        )}
      </section>

      <section className="px-3 py-2.5">
        <header className="mb-2 flex items-center justify-between gap-2">
          <span className={UI_TOKENS.layout.sectionTitle}>Selected entity</span>
          {selectedEntityId && (
            <button
              type="button"
              onClick={onClearEntity}
              className={UI_TOKENS.button.miniPill}
            >
              Clear
            </button>
          )}
        </header>

        {!selectedEntityId || !telemetry ? (
          <p className="text-[11px] leading-relaxed text-text-faint">{pickHint}</p>
        ) : (
          <>
            <div className="mb-2 flex items-center gap-2">
              <span className="text-xs font-semibold text-text-main">{telemetry.label}</span>
              <span className={UI_TOKENS.chip.mono}>{telemetry.kind}</span>
              <button
                type="button"
                onClick={() => onFocusEntity(telemetry.entityId)}
                className={UI_TOKENS.button.miniPillActive + ' ml-auto'}
              >
                <CrosshairIcon className="h-2.5 w-2.5" />
                Focus in 3D
              </button>
            </div>

            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 font-mono text-[10.5px]">
              <dt className="text-text-faint">position</dt>
              <dd className="text-text-body">
                {telemetry.position.x.toFixed(2)}, {telemetry.position.y.toFixed(2)},{' '}
                {telemetry.position.z.toFixed(2)}
              </dd>
              <dt className="text-text-faint">yaw / pitch</dt>
              <dd className="text-text-body">
                {telemetry.rotationYDeg.toFixed(0)}° / {telemetry.pitchDeg.toFixed(0)}°
              </dd>
              <dt className="text-text-faint">blocking cue</dt>
              <dd className="truncate text-text-body">{telemetry.blockingCueId ?? '—'}</dd>
              <dt className="text-text-faint">highlighted</dt>
              <dd className="text-text-body">{telemetry.highlighted ? 'yes' : 'no'}</dd>
            </dl>

            {telemetry.note && (
              <p className="mt-1.5 text-[11px] leading-relaxed text-text-muted">{telemetry.note}</p>
            )}

            <div className="mt-3">
              <div className={UI_TOKENS.layout.sectionTitleMini}>
                Its active cues ({selectedEntityCues.length})
              </div>
              {selectedEntityCues.length === 0 ? (
                <p className="mt-1 text-[11px] text-text-faint">none at this timestamp</p>
              ) : (
                <ul className="mt-1.5 space-y-1">
                  {selectedEntityCues.map((cue) => (
                    <li
                      key={cue.id}
                      className="rounded-lg border border-border-subtle bg-surface-subtle px-2 py-1.5"
                    >
                      <span className={cueBadgeClass(cue.type) + ' mr-1.5'}>{cue.type}</span>
                      <span className="font-script text-[12px] leading-[1.45] text-text-body">
                        {cue.selectedText}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="mt-3">
              <div className={UI_TOKENS.layout.sectionTitleMini}>
                Its active Sub-States ({selectedEntitySubStates.length})
              </div>
              {selectedEntitySubStates.length === 0 ? (
                <p className="mt-1 text-[11px] text-text-faint">none at this timestamp</p>
              ) : (
                <ul className="mt-1.5 space-y-1">
                  {selectedEntitySubStates.map((subState) => (
                    <li
                      key={subState.id}
                      className="rounded-lg border border-border-subtle bg-surface-subtle px-2 py-1.5"
                    >
                      <span className="mr-1.5 font-mono text-[10px] text-text-faint">
                        {subState.id}
                      </span>
                      <span className="font-script text-[12px] leading-[1.45] text-text-body">
                        {subState.raw}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}

        <p className="mt-3 font-mono text-[10px] text-text-faint">
          {dataset.stats.cueCount} cues · {dataset.stats.subStateCount} Sub-States ·{' '}
          {dataset.shots.length} shots
        </p>
      </section>
    </div>
  );
}
