import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildSubStateSegments } from '../core/cues';
import type { BoundCue, FofDataset, ScriptMacroBlock, ScriptPart } from '../core/dataset';

import { isAutoScrollSuppressed, isUserScrollAttributable } from './autoScrollPolicy';

const EMPTY_SET: ReadonlySet<string> = new Set<string>();

export { AUTO_SCROLL_YIELD_MS, USER_INPUT_WINDOW_MS } from './autoScrollPolicy';

function CollapsibleBlock({ block }: { block: ScriptMacroBlock }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-slate-900">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-400 hover:bg-slate-900"
      >
        <span className="w-3 text-slate-500">{open ? '▾' : '▸'}</span>
        <span>[{block.name}]</span>
      </button>
      {open && (
        <pre className="whitespace-pre-wrap px-6 pb-2 font-mono text-[11px] leading-relaxed text-slate-400">
          {block.rawBody}
        </pre>
      )}
    </div>
  );
}

function PartSection({
  part,
  cuesById,
  activeCueIds,
  activeSubStateIds,
  highlightSubStateIds,
  registerSubState,
  onSelectSubState,
}: {
  part: ScriptPart;
  cuesById: ReadonlyMap<string, BoundCue>;
  activeCueIds: ReadonlySet<string>;
  activeSubStateIds: ReadonlySet<string>;
  highlightSubStateIds: ReadonlySet<string>;
  registerSubState: (id: string, el: HTMLElement | null) => void;
  onSelectSubState: (id: string) => void;
}) {
  return (
    <section>
      <header className="sticky top-0 z-10 bg-slate-900/95 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-300">
        {part.partId === 'P1' ? 'Part I' : 'Part II'} · {part.title}
      </header>

      {part.macroBlocks.map((block) => (
        <CollapsibleBlock key={block.id} block={block} />
      ))}

      {part.macroStates.map((macro) => (
        <div key={macro.id} className="border-b border-slate-900 px-3 py-1.5">
          <div className="mb-1 text-[10px] font-semibold text-slate-500">{macro.id}</div>
          <div className="space-y-1">
            {macro.subStates.map((subState) => {
              const isActive = activeSubStateIds.has(subState.id);
              const isHighlighted = highlightSubStateIds.has(subState.id);
              const segments = buildSubStateSegments(subState, cuesById, activeCueIds);
              return (
                <div
                  key={subState.id}
                  ref={(el) => registerSubState(subState.id, el)}
                  data-sub-state={subState.id}
                  onClick={() => onSelectSubState(subState.id)}
                  className={`cursor-pointer rounded px-2 py-1 font-mono text-[11px] leading-relaxed ${
                    isActive
                      ? 'bg-amber-500/15 text-amber-100 ring-1 ring-amber-500/40'
                      : 'text-slate-400 hover:bg-slate-900'
                  } ${isHighlighted ? 'outline outline-1 outline-sky-400/70' : ''}`}
                >
                  <span className="mr-2 select-none text-[10px] text-slate-600">{subState.index}</span>
                  {subState.tag && (
                    <span className="mr-1.5 text-sky-400">[{subState.tag}]</span>
                  )}
                  {segments.map((segment, i) =>
                    segment.cueIds.length > 0 ? (
                      <span
                        key={i}
                        className={
                          segment.active
                            ? 'rounded bg-amber-400/30 px-0.5 text-amber-100'
                            : 'underline decoration-slate-600 underline-offset-2'
                        }
                      >
                        {segment.text}
                      </span>
                    ) : (
                      <span key={i}>{segment.text}</span>
                    ),
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}

export interface ScriptReaderProps {
  dataset: FofDataset;
  activeCueIds: ReadonlySet<string>;
  activeSubStateIds: ReadonlySet<string>;
  highlightSubStateIds?: ReadonlySet<string>;
  onSelectSubState: (subStateId: string) => void;
}

export function ScriptReader({
  dataset,
  activeCueIds,
  activeSubStateIds,
  highlightSubStateIds,
  onSelectSubState,
}: ScriptReaderProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const elementRefs = useRef(new Map<string, HTMLElement>());
  const lastUserScrollMsRef = useRef(Number.NEGATIVE_INFINITY);
  const programmaticScrollRef = useRef(false);
  const [yielding, setYielding] = useState(false);

  const cuesById = useMemo(
    () => new Map<string, BoundCue>(dataset.cues.map((cue) => [cue.id, cue] as const)),
    [dataset.cues],
  );

  const registerSubState = useCallback((id: string, el: HTMLElement | null) => {
    if (el) elementRefs.current.set(id, el);
    else elementRefs.current.delete(id);
  }, []);

  const firstActiveId = activeSubStateIds.size > 0 ? [...activeSubStateIds][0] : null;

  const scrollToActive = useCallback(() => {
    const container = containerRef.current;
    const target = firstActiveId ? elementRefs.current.get(firstActiveId) : null;
    if (!container || !target) return;
    programmaticScrollRef.current = true;
    const clear = () => {
      programmaticScrollRef.current = false;
    };
    container.addEventListener('scrollend', clear, { once: true });
    window.setTimeout(clear, 1500);
    target.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [firstActiveId]);

  // Follow the active Sub-State, but yield to the user after a manual scroll.
  useEffect(() => {
    if (!firstActiveId) return;
    if (isAutoScrollSuppressed(performance.now(), lastUserScrollMsRef.current)) {
      setYielding(true);
      return;
    }
    setYielding(false);
    scrollToActive();
  }, [firstActiveId, scrollToActive]);

  const lastUserInputMsRef = useRef(0);

  const markUserInput = useCallback(() => {
    lastUserInputMsRef.current = performance.now();
    // Real input always wins over an in-flight auto-scroll.
    programmaticScrollRef.current = false;
  }, []);

  const handleScroll = useCallback(() => {
    const now = performance.now();
    // Only a scroll preceded by real input counts as the user taking over; layout
    // shifts and our own smooth scrolls must never suppress auto-follow.
    if (!isUserScrollAttributable(now, lastUserInputMsRef.current, programmaticScrollRef.current)) {
      return;
    }
    lastUserScrollMsRef.current = now;
    setYielding(true);
  }, []);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex items-center justify-between gap-2 border-b border-slate-800 px-3 py-1">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
          Auteur Script v0.4.0
        </span>
        {yielding && (
          <button
            type="button"
            onClick={() => {
              lastUserScrollMsRef.current = 0;
              setYielding(false);
              scrollToActive();
            }}
            className="rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300 hover:bg-slate-700"
          >
            Jump to active
          </button>
        )}
      </header>

      <div
        ref={containerRef}
        onScroll={handleScroll}
        onWheel={markUserInput}
        onPointerDown={markUserInput}
        onKeyDown={markUserInput}
        onTouchStart={markUserInput}
        tabIndex={0}
        aria-label="Auteur script"
        data-script-scroll="true"
        className="min-h-0 flex-1 overflow-y-auto"
      >
        {dataset.parts.map((part) => (
          <PartSection
            key={part.partId}
            part={part}
            cuesById={cuesById}
            activeCueIds={activeCueIds}
            activeSubStateIds={activeSubStateIds}
            highlightSubStateIds={highlightSubStateIds ?? EMPTY_SET}
            registerSubState={registerSubState}
            onSelectSubState={onSelectSubState}
          />
        ))}
      </div>
    </div>
  );
}
