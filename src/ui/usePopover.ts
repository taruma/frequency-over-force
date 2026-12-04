import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type RefObject,
} from 'react';

export interface PopoverController {
  open: boolean;
  /** Id of the popover element, for the trigger's `aria-controls`. */
  id: string;
  rootRef: RefObject<HTMLDivElement | null>;
  triggerRef: RefObject<HTMLButtonElement | null>;
  toggle: () => void;
  close: () => void;
  /** Spread on the wrapper that holds both the trigger and the popover. */
  rootProps: {
    onBlur: (event: FocusEvent<HTMLDivElement>) => void;
    onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  };
}

/**
 * One popover behaviour for every menu in the app: a single open flag, close on a
 * pointer press outside, Escape (with focus returned to the trigger), close when
 * focus tabs out, and key isolation so the global single-key shortcuts never fire
 * while a control inside the popover has focus.
 */
export function usePopover(): PopoverController {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const id = useId();

  const toggle = useCallback(() => setOpen((value) => !value), []);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    // Escape must also work while focus sits outside the popover — after the control
    // that had focus was removed, for instance — where the React handler below never runs.
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      triggerRef.current?.focus();
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const onBlur = useCallback((event: FocusEvent<HTMLDivElement>) => {
    // Tabbing past the last control closes the popover. A null related target is the
    // window losing focus, not the user leaving, so it must not close: a pointer press
    // outside is handled by the listener above instead.
    const next = event.relatedTarget;
    if (next && !event.currentTarget.contains(next)) setOpen(false);
  }, []);

  const onKeyDown = useCallback((event: KeyboardEvent<HTMLDivElement>) => {
    // While the popover has focus its controls own the keyboard: Space and Enter
    // activate the focused control instead of reaching the global play shortcut.
    event.stopPropagation();
    if (event.key === 'Escape') {
      setOpen(false);
      triggerRef.current?.focus();
    }
  }, []);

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
