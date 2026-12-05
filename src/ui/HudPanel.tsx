import { useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import {
  HUD_OPACITY_DEFAULT,
  HUD_RESIZE_HANDLES,
  PANEL_HEADER_H,
  clampRect,
  resizeRect,
  type HudBounds,
  type HudRect,
  type HudResizeHandle,
} from './hudLayout';
import { OpacitySlider } from './OpacitySlider';
import { CloseIcon, ReplayIcon } from './icons';
import { UI_TOKENS } from './tokens';

export interface HudPanelProps {
  /** Stable hook for tests and debugging, rendered as `data-panel`. */
  panelId?: string;
  rect: HudRect;
  bounds: HudBounds;
  minWidth: number;
  minHeight: number;
  /** Leading icon of the title bar, so every window reads the same way. */
  icon?: ReactNode;
  title: string;
  /** Actions that belong to this window alone (the script's expand). */
  actions?: ReactNode;
  /** Docked above the window's top-left corner, outside its clip, moving and hiding with it. */
  above?: ReactNode;
  /** The shared window opacity in percent; every window header shows the same slider. */
  opacity?: number;
  onOpacityChange?: (percent: number) => void;
  /** Puts this window back at its default position and size. */
  onReset?: () => void;
  /** Hides this window; it stays mounted and comes back from the header settings. */
  onClose?: () => void;
  /** Committed once, on pointer release — never per pointer move. */
  onCommit: (next: HudRect) => void;
  /** Hidden panels keep their box and their children mounted, but stop painting and taking input. */
  hidden?: boolean;
  resizable?: boolean;
  /** Custom resize maths (the film window locks 16:9). Defaults to free resize. */
  resize?: (
    origin: HudRect,
    handle: HudResizeHandle,
    dx: number,
    dy: number,
    bounds: HudBounds,
    min: { w: number; h: number },
  ) => HudRect;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}

interface DragState {
  pointerId: number;
  mode: 'move' | 'resize';
  /** The corner being dragged; null while the title bar moves the window. */
  handle: HudResizeHandle | null;
  startX: number;
  startY: number;
  origin: HudRect;
  next: HudRect;
}

/** A slot above a window needs this much room, or it flips below instead of leaving the stage. */
const ABOVE_CLEARANCE = 32;

/** Where each corner handle sits and which way it points. */
const RESIZE_HANDLE_CLASS: Record<HudResizeHandle, string> = {
  nw: 'left-0 top-0 cursor-nwse-resize',
  ne: 'right-0 top-0 cursor-nesw-resize',
  sw: 'bottom-0 left-0 cursor-nesw-resize',
  se: 'bottom-0 right-0 cursor-nwse-resize',
};

const RESIZE_HANDLE_GLYPH: Record<HudResizeHandle, string> = {
  nw: 'left-0.5 top-0.5 border-l-2 border-t-2',
  ne: 'right-0.5 top-0.5 border-r-2 border-t-2',
  sw: 'bottom-0.5 left-0.5 border-b-2 border-l-2',
  se: 'bottom-0.5 right-0.5 border-b-2 border-r-2',
};

/**
 * Draggable HUD window layered over the stage.
 *
 * Drag and resize mutate the element's inline transform/size directly, so a
 * pointer move costs no React render and never touches the WebGL canvas; the
 * committed rectangle is pushed to React state (and persisted) on release.
 *
 * The title bar is the same in every window — icon, title, the window's own
 * actions, then the shared opacity slider, reset and hide controls — so no window
 * brings its own chrome.
 */
export function HudPanel({
  panelId,
  rect,
  bounds,
  minWidth,
  minHeight,
  icon,
  title,
  actions,
  above,
  opacity,
  onOpacityChange,
  onReset,
  onClose,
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

  const begin =
    (mode: DragState['mode'], handle: HudResizeHandle | null = null) =>
    (event: ReactPointerEvent<HTMLElement>) => {
      if (event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
      dragRef.current = {
        pointerId: event.pointerId,
        mode,
        handle,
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
      drag.mode === 'move' || !drag.handle
        ? clampRect(
            { ...drag.origin, x: drag.origin.x + dx, y: drag.origin.y + dy },
            boundsRef.current,
            minRef.current,
          )
        : clampRect(
            resize
              ? resize(drag.origin, drag.handle, dx, dy, boundsRef.current, minRef.current)
              : resizeRect(drag.origin, drag.handle, dx, dy, boundsRef.current, minRef.current),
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
    <div
      ref={panelRef}
      data-panel={panelId}
      style={{
        transform: 'translate3d(' + rect.x + 'px,' + rect.y + 'px,0)',
        width: rect.w + 'px',
        height: rect.h + 'px',
        // The shared opacity lives on the HUD layer; a hidden window is fully transparent.
        opacity: hidden ? 0 : 1,
      }}
      className={
        'pointer-events-none absolute left-0 top-0 ' +
        UI_TOKENS.motion.fadeSlow +
        (className ? ' ' + className : '')
      }
    >
      {above && (
        // Outside the clipped window, so it is never cut off; it flips below when the
        // window is parked against the top of the stage and there is no room above.
        <div
          data-panel-above="true"
          className={
            'absolute left-0 ' +
            (rect.y >= ABOVE_CLEARANCE ? 'bottom-full mb-1' : 'top-full mt-1') +
            (hidden ? ' pointer-events-none' : ' pointer-events-auto')
          }
        >
          {above}
        </div>
      )}

      <section
        className={
          '@container obs-hud-panel flex h-full w-full flex-col overflow-hidden rounded-xl border border-border-main text-text-main ' +
          (hidden ? 'pointer-events-none' : 'pointer-events-auto')
        }
      >
      <header
        onPointerDown={begin('move')}
        onPointerMove={handleMove}
        onPointerUp={finish}
        onPointerCancel={finish}
        style={{ height: PANEL_HEADER_H }}
        className="flex shrink-0 cursor-grab select-none items-center gap-1 border-b border-border-subtle bg-surface-subtle/80 px-3 touch-none active:cursor-grabbing"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
          {icon && <span className="flex shrink-0 items-center text-text-faint">{icon}</span>}
          <span className={UI_TOKENS.layout.sectionTitleMini + ' truncate'}>{title}</span>
        </div>
        {(actions || onOpacityChange || onReset || onClose) && (
          // Presses on the controls must not start a drag. They also sit above the top
          // corner handles, which overlap this corner.
          <div
            onPointerDown={(event) => event.stopPropagation()}
            className="relative z-10 flex shrink-0 items-center gap-1"
          >
            {actions}
            {onOpacityChange && (
              <OpacitySlider
                value={opacity ?? HUD_OPACITY_DEFAULT}
                onChange={onOpacityChange}
                label={title}
              />
            )}
            {onReset && (
              <button
                type="button"
                onClick={onReset}
                title={'Reset ' + title}
                aria-label={'Reset ' + title}
                className={UI_TOKENS.button.headerIcon}
              >
                <ReplayIcon className="h-3.5 w-3.5" />
              </button>
            )}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                title={'Hide ' + title}
                aria-label={'Hide ' + title}
                className={UI_TOKENS.button.headerIcon}
              >
                <CloseIcon className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </header>

      <div className={'min-h-0 flex-1 ' + bodyClassName}>{children}</div>

      {resizable &&
        HUD_RESIZE_HANDLES.map((handle) => (
          <div
            key={handle}
            aria-hidden="true"
            data-resize-handle={handle}
            onPointerDown={begin('resize', handle)}
            onPointerMove={handleMove}
            onPointerUp={finish}
            onPointerCancel={finish}
            className={'absolute h-4 w-4 touch-none ' + RESIZE_HANDLE_CLASS[handle]}
          >
            <span className={'absolute h-2 w-2 border-text-faint ' + RESIZE_HANDLE_GLYPH[handle]} />
          </div>
        ))}
      </section>
    </div>
  );
}
