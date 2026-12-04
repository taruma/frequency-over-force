import { useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { PANEL_HEADER_H, clamp, clampRect, type HudBounds, type HudRect } from './hudLayout';

export interface HudPanelProps {
  /** Stable hook for tests and debugging, rendered as `data-panel`. */
  panelId?: string;
  rect: HudRect;
  bounds: HudBounds;
  minWidth: number;
  minHeight: number;
  title: ReactNode;
  actions?: ReactNode;
  /** Committed once, on pointer release — never per pointer move. */
  onCommit: (next: HudRect) => void;
  /** Hidden panels keep their box and their children mounted, but stop painting and taking input. */
  hidden?: boolean;
  resizable?: boolean;
  /** Custom resize maths (the film window locks 16:9). Defaults to free resize. */
  resize?: (origin: HudRect, dx: number, dy: number, bounds: HudBounds, min: { w: number; h: number }) => HudRect;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}

interface DragState {
  pointerId: number;
  mode: 'move' | 'resize';
  startX: number;
  startY: number;
  origin: HudRect;
  next: HudRect;
}

/**
 * Draggable HUD window layered over the stage.
 *
 * Drag and resize mutate the element's inline transform/size directly, so a
 * pointer move costs no React render and never touches the WebGL canvas; the
 * committed rectangle is pushed to React state (and persisted) on release.
 */
export function HudPanel({
  panelId,
  rect,
  bounds,
  minWidth,
  minHeight,
  title,
  actions,
  onCommit,
  hidden = false,
  resizable = false,
  resize,
  className = '',
  bodyClassName = '',
  children,
}: HudPanelProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const boundsRef = useRef(bounds);
  boundsRef.current = bounds;
  const minRef = useRef({ w: minWidth, h: minHeight });
  minRef.current = { w: minWidth, h: minHeight };

  const begin = (mode: DragState['mode']) => (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      mode,
      startX: event.clientX,
      startY: event.clientY,
      origin: rect,
      next: rect,
    };
  };

  const handleMove = (event: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    const panel = panelRef.current;
    if (!drag || !panel || drag.pointerId !== event.pointerId) return;

    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const next =
      drag.mode === 'move'
        ? clampRect(
            { ...drag.origin, x: drag.origin.x + dx, y: drag.origin.y + dy },
            boundsRef.current,
            minRef.current,
          )
        : clampRect(
            resize
              ? resize(drag.origin, dx, dy, boundsRef.current, minRef.current)
              : {
                  ...drag.origin,
                  w: clamp(drag.origin.w + dx, minRef.current.w, Math.max(minRef.current.w, boundsRef.current.w - 32)),
                  h: clamp(drag.origin.h + dy, minRef.current.h, Math.max(minRef.current.h, boundsRef.current.h - 32)),
                },
            boundsRef.current,
            minRef.current,
          );

    drag.next = next;
    panel.style.transform = 'translate3d(' + next.x + 'px,' + next.y + 'px,0)';
    panel.style.width = next.w + 'px';
    panel.style.height = next.h + 'px';
  };

  const finish = (event: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    const { origin, next } = drag;
    if (next.x === origin.x && next.y === origin.y && next.w === origin.w && next.h === origin.h) return;
    onCommit(next);
  };

  return (
    <section
      ref={panelRef}
      data-panel={panelId}
      style={{
        transform: 'translate3d(' + rect.x + 'px,' + rect.y + 'px,0)',
        width: rect.w + 'px',
        height: rect.h + 'px',
      }}
      className={
        '@container obs-hud-panel absolute left-0 top-0 flex flex-col overflow-hidden rounded-xl border border-border-main text-text-main transition-opacity duration-300 ' +
        (hidden ? 'pointer-events-none opacity-0' : 'pointer-events-auto opacity-100') +
        (className ? ' ' + className : '')
      }
    >
      <header
        onPointerDown={begin('move')}
        onPointerMove={handleMove}
        onPointerUp={finish}
        onPointerCancel={finish}
        style={{ height: PANEL_HEADER_H }}
        className="flex shrink-0 cursor-grab select-none items-center gap-2 border-b border-border-subtle bg-surface-subtle/80 px-3 touch-none active:cursor-grabbing"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">{title}</div>
        {actions && (
          <div
            onPointerDown={(event) => event.stopPropagation()}
            className="flex shrink-0 items-center gap-1"
          >
            {actions}
          </div>
        )}
      </header>

      <div className={'min-h-0 flex-1 ' + bodyClassName}>{children}</div>

      {resizable && (
        <div
          aria-hidden="true"
          onPointerDown={begin('resize')}
          onPointerMove={handleMove}
          onPointerUp={finish}
          onPointerCancel={finish}
          className="absolute bottom-0 right-0 h-4 w-4 cursor-nwse-resize touch-none"
        >
          <span className="absolute bottom-0.5 right-0.5 h-2 w-2 border-b-2 border-r-2 border-text-faint" />
        </div>
      )}
    </section>
  );
}
