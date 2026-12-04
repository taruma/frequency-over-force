import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type RefObject,
} from 'react';

export interface PopoverController {
  open: boolean;
  /** Id of the popover element, for the trigger's `aria-controls`. */
  id: string;
  rootRef: RefObject<HTMLDivElement | null>;
  triggerRef: RefObject<HTMLButtonElement | null>;
  /** Pass the trigger's click event so a pointer close can hand the keyboard back. */
  toggle: (event?: MouseEvent<HTMLButtonElement>) => void;
  close: () => void;
  /** Spread on the wrapper that holds both the trigger and the popover. */
  rootProps: {
    onBlur: (event: FocusEvent<HTMLDivElement>) => void;
    onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  };
}

/**
 * Keys a focused control inside a popover owns: they must never reach the global
 * single-key shortcuts. Every other key (arrows, `1` `2` `3`, `H`, `V`, `[` `]`) still does,
 * so opening a menu never costs the transport or camera shortcuts.
 */
export function popoverOwnsKey(key: string, code: string): boolean {
  return key === 'Escape' || key === 'Enter' || key === ' ' || code === 'Space';
}

/**
 * One popover behaviour for every menu in the app: a single open flag, close on a
 * pointer press outside, Escape (with focus returned to the trigger for keyboard users),
 * close when focus tabs out, and key isolation for the keys the menu's own controls use.
 */
export function usePopover(): PopoverController {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const openedByPointerRef = useRef(false);
  const id = useId();

  const close = useCallback(() => setOpen(false), []);

  const releaseFocus = useCallback(() => {
    // A keyboard user gets focus back on the button they opened. A pointer user has no use
    // for it, and a focused button would swallow the Space play shortcut.
    if (openedByPointerRef.current) triggerRef.current?.blur();
    else triggerRef.current?.focus();
  }, []);

  const toggle = useCallback(
    (event?: MouseEvent<HTMLButtonElement>) => {
      // A click with a count is a pointer press; keyboard activation reports 0.
      const byPointer = (event?.detail ?? 0) > 0;
      openedByPointerRef.current = byPointer;
      setOpen((value) => !value);
      if (open && byPointer) triggerRef.current?.blur();
    },
    [open],
  );

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    // Escape must also work while focus sits outside the popover — after the control
    // that had focus was removed, for instance — where the React handler below never runs.
    // The capture phase runs before the global shortcut listener, so an open popover
    // keeps Escape to itself instead of also clearing the 3D selection.
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setOpen(false);
      releaseFocus();
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, releaseFocus]);

  const onBlur = useCallback((event: FocusEvent<HTMLDivElement>) => {
    // Tabbing past the last control closes the popover. A null related target is the
    // window losing focus, not the user leaving, so it must not close: a pointer press
    // outside is handled by the listener above instead.
    const next = event.relatedTarget;
    if (next && !event.currentTarget.contains(next)) setOpen(false);
  }, []);

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      const isEscape = event.key === 'Escape';
      // Escape only concerns an open popover; closed, it belongs to the app's shortcuts.
      if (isEscape && !open) return;
      if (!isEscape && !popoverOwnsKey(event.key, event.code)) return;
      // Space and Enter activate the focused control instead of reaching the global play
      // shortcut.
      event.stopPropagation();
      if (isEscape) {
        setOpen(false);
        releaseFocus();
      }
    },
    [open, releaseFocus],
  );

  return {
    open,
    id,
    rootRef,
    triggerRef,
    toggle,
    close,
    rootProps: { onBlur, onKeyDown },
  };
}
