import type { BoundCue, FofDataset } from '../core/dataset';
import type { EntityTelemetry } from '../core/crosslink';
import type { ScriptSubState } from '../core/dataset';

const TYPE_BADGE: Record<string, string> = {
  shot: 'bg-violet-500/20 text-violet-300',
  action: 'bg-sky-500/20 text-sky-300',
  audio: 'bg-emerald-500/20 text-emerald-300',
  dialogue: 'bg-amber-500/20 text-amber-300',
  environment: 'bg-teal-500/20 text-teal-300',
};

function fmt(seconds: number): string {
  return `${seconds.toFixed(2)}s`;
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
  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto text-[11px] text-slate-300">
      <section className="border-b border-slate-800 px-3 py-2">
        <header className="mb-1 flex items-center justify-between">
          <span className="font-semibold uppercase tracking-wide text-slate-400">
            Active cues @ {fmt(timestampSec)}
          </span>
          <span className="text-slate-500">{activeCues.length}</span>
        </header>

        {activeCues.length === 0 ? (
          <p className="text-slate-500">
            No cues active — fade &amp; title card (SPEC.md §5.2).
          </p>
        ) : (
          <ul className="space-y-1.5">
            {activeCues.map((cue) => (
              <li key={cue.id} className="rounded bg-slate-900/70 px-2 py-1.5">
                <div className="flex items-center gap-1.5">
                  <span className={`rounded px-1 text-[10px] ${TYPE_BADGE[cue.type] ?? ''}`}>
                    {cue.type}
                  </span>
                  <span className="font-mono text-[10px] text-slate-500">
                    {fmt(cue.startTime)}–{fmt(cue.endTime)}
                  </span>
                  <span className="ml-auto font-mono text-[10px] text-slate-600">
                    {cue.subStateId}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-slate-300">{cue.selectedText}</p>
                <div className="mt-1 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onPlayCue(cue)}
                    className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] hover:bg-slate-700"
                  >
                    Play
                  </button>
                  <button
                    type="button"
                    onClick={() => onLoopCue(cue)}
                    className={`rounded px-1.5 py-0.5 text-[10px] ${
                      loopCueId === cue.id
                        ? 'bg-amber-500 font-semibold text-slate-950'
                        : 'bg-slate-800 hover:bg-slate-700'
                    }`}
                  >
                    {loopCueId === cue.id ? 'Looping' : 'Loop'}
                  </button>
                  {cue.entityIds.length > 0 && (
                    <span className="ml-auto text-[10px] text-slate-500">
                      {cue.entityIds.join(', ')}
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
            className="mt-2 w-full rounded bg-slate-800 py-1 text-[10px] hover:bg-slate-700"
          >
            Stop looping {loopCueId}
          </button>
        )}
      </section>

      <section className="border-b border-slate-800 px-3 py-2">
        <header className="mb-1 flex items-center justify-between">
          <span className="font-semibold uppercase tracking-wide text-slate-400">Stage camera</span>
          {telemetry?.shotId && <span className="font-mono text-[10px] text-slate-500">{telemetry.shotId}</span>}
        </header>
        {telemetry ? (
          <dl className="grid grid-cols-2 gap-x-2 gap-y-0.5 font-mono text-[10px]">
            <dt className="text-slate-500">shot</dt>
            <dd className="truncate text-slate-300">{telemetry.shotLabel ?? '—'}</dd>
            <dt className="text-slate-500">lens</dt>
            <dd className="text-slate-300">{telemetry.lensMm}mm</dd>
            <dt className="text-slate-500">dof</dt>
            <dd className="text-slate-300">
              {telemetry.dofPreset} · f/{Number.isFinite(telemetry.apertureFStop) ? telemetry.apertureFStop : '—'}
            </dd>
            <dt className="text-slate-500">focus</dt>
            <dd className="text-slate-300">{telemetry.focusDistanceM.toFixed(2)}m</dd>
          </dl>
        ) : (
          <p className="text-slate-500">Select an entity to see its shot and optics.</p>
        )}
      </section>

      <section className="px-3 py-2">
        <header className="mb-1 flex items-center justify-between">
          <span className="font-semibold uppercase tracking-wide text-slate-400">Selected entity</span>
          {selectedEntityId && (
            <button
              type="button"
              onClick={onClearEntity}
              className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] hover:bg-slate-700"
            >
              Clear
            </button>
          )}
        </header>

        {!selectedEntityId || !telemetry ? (
          <p className="text-slate-500">
            Click a mannequin, prop or the camera frustum in the 3D stage.
          </p>
        ) : (
          <>
            <div className="mb-1 flex items-center gap-2">
              <span className="font-semibold text-amber-300">{telemetry.label}</span>
              <span className="text-[10px] text-slate-500">{telemetry.kind}</span>
              <button
                type="button"
                onClick={() => onFocusEntity(telemetry.entityId)}
                className="ml-auto rounded bg-sky-500 px-1.5 py-0.5 text-[10px] font-semibold text-slate-950 hover:bg-sky-400"
              >
                Focus in 3D
              </button>
            </div>

            <dl className="grid grid-cols-2 gap-x-2 gap-y-0.5 font-mono text-[10px]">
              <dt className="text-slate-500">position</dt>
              <dd className="text-slate-300">
                {telemetry.position.x.toFixed(2)}, {telemetry.position.y.toFixed(2)},{' '}
                {telemetry.position.z.toFixed(2)}
              </dd>
              <dt className="text-slate-500">yaw / pitch</dt>
              <dd className="text-slate-300">
                {telemetry.rotationYDeg.toFixed(0)}° / {telemetry.pitchDeg.toFixed(0)}°
              </dd>
              <dt className="text-slate-500">blocking cue</dt>
              <dd className="truncate text-slate-300">{telemetry.blockingCueId ?? '—'}</dd>
              <dt className="text-slate-500">highlighted</dt>
              <dd className="text-slate-300">{telemetry.highlighted ? 'yes' : 'no'}</dd>
            </dl>

            {telemetry.note && <p className="mt-1 text-[10px] text-slate-400">{telemetry.note}</p>}

            <div className="mt-2">
              <div className="text-[10px] uppercase tracking-wide text-slate-500">
                Its active cues ({selectedEntityCues.length})
              </div>
              {selectedEntityCues.length === 0 ? (
                <p className="text-slate-500">none at this timestamp</p>
              ) : (
                <ul className="mt-1 space-y-1">
                  {selectedEntityCues.map((cue) => (
                    <li key={cue.id} className="rounded bg-slate-900/70 px-2 py-1">
                      <span className={`mr-1 rounded px-1 text-[10px] ${TYPE_BADGE[cue.type] ?? ''}`}>
                        {cue.type}
                      </span>
                      <span className="text-slate-300">{cue.selectedText}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="mt-2">
              <div className="text-[10px] uppercase tracking-wide text-slate-500">
                Its active Sub-States ({selectedEntitySubStates.length})
              </div>
              {selectedEntitySubStates.length === 0 ? (
                <p className="text-slate-500">none at this timestamp</p>
              ) : (
                <ul className="mt-1 space-y-1">
                  {selectedEntitySubStates.map((subState) => (
                    <li key={subState.id} className="rounded bg-slate-900/70 px-2 py-1">
                      <span className="mr-1 font-mono text-[10px] text-slate-500">{subState.id}</span>
                      <span className="text-slate-300">{subState.raw}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}

        <p className="mt-3 text-[10px] text-slate-600">
          {dataset.stats.cueCount} cues · {dataset.stats.subStateCount} Sub-States ·{' '}
          {dataset.shots.length} shots
        </p>
      </section>
    </div>
  );
}
