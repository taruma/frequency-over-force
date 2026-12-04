/**
 * Top-level viewing mode: which set of windows the observatory shows over the
 * diorama. Switching a view only changes visibility — every window stays
 * mounted, so the film host and the master clock are never touched.
 *
 * Storage lives here; React state lives in the app shell. `window.localStorage`
 * is only touched inside guarded calls, so the module also loads under node.
 */

export type ObservatoryView = 'film-diorama' | 'details';

export const OBSERVATORY_VIEWS: readonly ObservatoryView[] = ['film-diorama', 'details'];

export const OBSERVATORY_VIEW_LABELS: Readonly<Record<ObservatoryView, string>> = {
  'film-diorama': 'Film & Diorama',
  details: 'Details',
};

/** The observatory opens on the reference film and the diorama. */
export const DEFAULT_OBSERVATORY_VIEW: ObservatoryView = 'film-diorama';

const STORAGE_KEY = 'fof-view-v1';

/** Returns the stored value when it names a view the app knows, otherwise the default. */
export function resolveObservatoryView(value: unknown): ObservatoryView {
  return OBSERVATORY_VIEWS.includes(value as ObservatoryView)
    ? (value as ObservatoryView)
    : DEFAULT_OBSERVATORY_VIEW;
}

/** Restores the saved view, falling back to the film and the diorama. */
export function loadObservatoryView(): ObservatoryView {
  try {
    return resolveObservatoryView(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULT_OBSERVATORY_VIEW;
  }
}

export function saveObservatoryView(view: ObservatoryView): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, view);
  } catch {
    // Storage can be unavailable (private mode); the choice then lasts for the session.
  }
}
