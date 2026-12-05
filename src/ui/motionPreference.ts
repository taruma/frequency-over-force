/**
 * The reduced-motion preference: what the user chose, what the OS asks for, and
 * the effective answer the app root publishes as `data-motion`.
 *
 * Storage is guarded exactly like `src/ui/stageLookStorage.ts`: a private-mode or
 * missing `localStorage` only costs persistence, never the control itself. The
 * pure resolver lives in `src/design/motion.ts`; this module only reads the two
 * inputs and keeps React in step with them.
 */
import { useCallback, useSyncExternalStore } from 'react';
import {
  DEFAULT_MOTION_PREFERENCE,
  resolveMotionPreference,
  resolveStoredMotionPreference,
  type MotionPreference,
} from '../design';

const STORAGE_KEY = 'fof-motion-pref-v1';
const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';

/** The stored choice; anything unreadable falls back to following the OS. */
export function loadMotionPreference(): MotionPreference {
  try {
    return resolveStoredMotionPreference(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULT_MOTION_PREFERENCE;
  }
}

export function saveMotionPreference(preference: MotionPreference): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, preference);
  } catch {
    // Storage can be unavailable (private mode); the choice then lasts for the session.
  }
}

/** True when the OS asks for reduced motion; false without a browser or `matchMedia`. */
export function osPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  try {
    return window.matchMedia(REDUCED_QUERY).matches;
  } catch {
    return false;
  }
}

type Listener = () => void;

const listeners = new Set<Listener>();

function notify(): void {
  for (const listener of listeners) listener();
}

/**
 * The store's snapshot is a primitive string, so `useSyncExternalStore` compares it
 * by value and never needs a cached object. Reading the two inputs per render costs
 * one `localStorage` read and one `matchMedia` call on the ~10Hz UI tier, and never
 * on the 60fps path.
 */
function readSnapshot(): string {
  const preference = loadMotionPreference();
  const reduced = resolveMotionPreference(osPrefersReducedMotion(), preference);
  return preference + '|' + (reduced ? '1' : '0');
}

/** Keeps the hook in step with the OS setting and with another tab's choice. */
function subscribe(listener: Listener): () => void {
  listeners.add(listener);

  const cleanups: Array<() => void> = [];
  if (typeof window !== 'undefined') {
    if (typeof window.addEventListener === 'function') {
      const onStorage = () => notify();
      window.addEventListener('storage', onStorage);
      cleanups.push(() => window.removeEventListener('storage', onStorage));
    }
    if (typeof window.matchMedia === 'function') {
      const query = window.matchMedia(REDUCED_QUERY);
      if (typeof query.addEventListener === 'function') {
        const onChange = () => notify();
        query.addEventListener('change', onChange);
        cleanups.push(() => query.removeEventListener('change', onChange));
      }
    }
  }

  return () => {
    listeners.delete(listener);
    for (const cleanup of cleanups) cleanup();
  };
}

/** The value the app root publishes as `data-motion`; the CSS keys off `reduced`. */
export function motionDataAttribute(reduced: boolean): 'full' | 'reduced' {
  return reduced ? 'reduced' : 'full';
}

export interface MotionPreferenceState {
  /** What the user chose: follow the OS, or pin full or reduced motion. */
  preference: MotionPreference;
  /** The effective answer: the OS setting unless the user pinned a choice. */
  reduced: boolean;
  setPreference: (preference: MotionPreference) => void;
}

export function useMotionPreference(): MotionPreferenceState {
  const snapshot = useSyncExternalStore(subscribe, readSnapshot, readSnapshot);
  const separator = snapshot.indexOf('|');
  const preference = snapshot.slice(0, separator) as MotionPreference;
  const reduced = snapshot.slice(separator + 1) === '1';
  const setPreference = useCallback((next: MotionPreference) => {
    saveMotionPreference(next);
    notify();
  }, []);

  return { preference, reduced, setPreference };
}
