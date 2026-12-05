import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BoundCue, FofDataset, ScriptPart } from '../core/dataset';

import { isAutoScrollSuppressed, isUserScrollAttributable } from './autoScrollPolicy';
import { CollapsibleBlock, MacroStateCard } from './scriptParts';
import { UI_TOKENS } from './tokens';

const EMPTY_SET: ReadonlySet<string> = new Set<string>();

export { AUTO_SCROLL_YIELD_MS, USER_INPUT_WINDOW_MS } from './autoScrollPolicy';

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
    <section className="space-y-1.5 px-3 pb-3">
      <header className="sticky top-0 z-10 -mx-3 mb-1 flex items-baseline gap-2 border-b border-border-subtle bg-surface/95 px-3 py-2 backdrop-blur-sm">
        <span className="font-serif text-heading font-bold tracking-tight text-text-main">
          {part.partId === 'P1' ? 'Part I' : 'Part II'}
        </span>
        <span className="truncate text-normal text-text-muted">{part.title}</span>
      </header>

      {part.macroBlocks.map((block) => (
        <CollapsibleBlock key={block.id} block={block} />
      ))}

      {part.macroStates.map((macro) => (
        <MacroStateCard
          key={macro.id}
          macro={macro}
          cuesById={cuesById}
          activeCueIds={activeCueIds}
          activeSubStateIds={activeSubStateIds}
          highlightSubStateIds={highlightSubStateIds}
          registerSubState={registerSubState}
          onSelectSubState={onSelectSubState}
        />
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
  /** The HUD panel supplies its own title bar, so the reader can render headerless. */
  showHeader?: boolean;
  /** True when motion is reduced: auto-follow then jumps instead of gliding. */
  reducedMotion: boolean;
}

export function ScriptReader({
  dataset,
  activeCueIds,
  activeSubStateIds,
  highlightSubStateIds,
  onSelectSubState,
  showHeader = true,
  reducedMotion,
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
    target.scrollIntoView({ block: 'center', behavior: reducedMotion ? 'auto' : 'smooth' });
  }, [firstActiveId, reducedMotion]);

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
      {showHeader && (
        <header className={UI_TOKENS.layout.panelHeader}>
          <span className={UI_TOKENS.layout.sectionTitle}>Auteur Script v0.4.0</span>
          {yielding && (
            <button
              type="button"
              onClick={() => {
                lastUserScrollMsRef.current = 0;
                setYielding(false);
                scrollToActive();
              }}
              className={UI_TOKENS.button.miniPill + ' ' + UI_TOKENS.motion.enterFade}
            >
              Jump to active
            </button>
          )}
        </header>
      )}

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
        className="auteur-pane-scroll min-h-0 flex-1 overflow-y-auto"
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
