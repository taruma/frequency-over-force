import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_OBSERVATORY_VIEW,
  OBSERVATORY_VIEWS,
  OBSERVATORY_VIEW_LABELS,
  loadObservatoryView,
  resolveObservatoryView,
  saveObservatoryView,
} from '../src/ui/viewMode';

type StorageStub = { getItem: (key: string) => string | null; setItem: (key: string, value: string) => void };

function setWindow(storage: StorageStub): void {
  (globalThis as unknown as { window?: unknown }).window = { localStorage: storage };
}

function stubStorage(initial: Record<string, string> = {}): Map<string, string> {
  const store = new Map(Object.entries(initial));
  setWindow({
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
  });
  return store;
}

afterEach(() => {
  delete (globalThis as unknown as { window?: unknown }).window;
});

describe('observatory view', () => {
  it('offers exactly the film-and-diorama view and the details view', () => {
    expect(OBSERVATORY_VIEWS).toEqual(['film-diorama', 'details']);
    expect(OBSERVATORY_VIEW_LABELS['film-diorama']).toBe('Film & Diorama');
    expect(OBSERVATORY_VIEW_LABELS.details).toBe('Details');
  });

  it('opens on the film and the diorama when nothing is stored', () => {
    stubStorage();
    expect(DEFAULT_OBSERVATORY_VIEW).toBe('film-diorama');
    expect(loadObservatoryView()).toBe('film-diorama');
  });

  it('remembers the last view across reloads', () => {
    const store = stubStorage();
    saveObservatoryView('details');
    expect(store.get('fof-view-v1')).toBe('details');
    expect(loadObservatoryView()).toBe('details');
  });

  it('falls back to the default for an unknown stored value', () => {
    stubStorage({ 'fof-view-v1': 'storyboard' });
    expect(loadObservatoryView()).toBe('film-diorama');
    expect(resolveObservatoryView('storyboard')).toBe('film-diorama');
    expect(resolveObservatoryView(null)).toBe('film-diorama');
    expect(resolveObservatoryView('details')).toBe('details');
  });

  it('survives storage that throws', () => {
    setWindow({
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    });
    expect(loadObservatoryView()).toBe('film-diorama');
    expect(() => saveObservatoryView('details')).not.toThrow();
  });

  it('loads under node, where there is no window at all', () => {
    expect(loadObservatoryView()).toBe('film-diorama');
    expect(() => saveObservatoryView('details')).not.toThrow();
  });
});
