import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  MOTION_PREFERENCE_LABELS,
  MOTION_PREFERENCES,
  resolveMotionPreference,
  resolveStoredMotionPreference,
} from '../src/design';
import {
  loadMotionPreference,
  motionDataAttribute,
  osPrefersReducedMotion,
  saveMotionPreference,
  useMotionPreference,
} from '../src/ui/motionPreference';

const STORAGE_KEY = 'fof-motion-pref-v1';

interface WindowStubOptions {
  /** What (prefers-reduced-motion: reduce) reports. */
  reduced?: boolean;
  /** Leave matchMedia out, as in a browser without it. */
  withoutMatchMedia?: boolean;
  /** Make every storage call throw, as in a blocked private mode. */
  storageThrows?: boolean;
}

function stubWindow(options: WindowStubOptions = {}): Map<string, string> {
  const store = new Map<string, string>();
  const stub: Record<string, unknown> = {
    localStorage: {
      getItem: (key: string) => {
        if (options.storageThrows) throw new Error('storage blocked');
        return store.get(key) ?? null;
      },
      setItem: (key: string, value: string) => {
        if (options.storageThrows) throw new Error('storage blocked');
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    },
  };
  if (!options.withoutMatchMedia) {
    stub.matchMedia = (query: string) => ({
      matches: query.includes('prefers-reduced-motion') ? Boolean(options.reduced) : false,
      addEventListener: () => {},
      removeEventListener: () => {},
    });
  }
  (globalThis as unknown as { window?: unknown }).window = stub;
  return store;
}

afterEach(() => {
  delete (globalThis as unknown as { window?: unknown }).window;
});

/** Renders the app root's motion attribute through the real hook. */
function Probe() {
  const motion = useMotionPreference();
  return (
    <div data-motion={motionDataAttribute(motion.reduced)} data-preference={motion.preference} />
  );
}

function renderProbe(): string {
  return renderToStaticMarkup(<Probe />);
}

describe('motion preference resolver', () => {
  it('follows the OS unless the user pinned a choice', () => {
    expect(resolveMotionPreference(false, 'system')).toBe(false);
    expect(resolveMotionPreference(true, 'system')).toBe(true);
    expect(resolveMotionPreference(false, 'full')).toBe(false);
    expect(resolveMotionPreference(true, 'full')).toBe(false);
    expect(resolveMotionPreference(false, 'reduced')).toBe(true);
    expect(resolveMotionPreference(true, 'reduced')).toBe(true);
  });

  it('offers exactly the three choices with their labels', () => {
    expect(MOTION_PREFERENCES).toEqual(['system', 'full', 'reduced']);
    expect(MOTION_PREFERENCE_LABELS).toEqual({ system: 'System', full: 'Full', reduced: 'Reduced' });
  });

  it('reads a stored value and falls back for anything else', () => {
    for (const preference of MOTION_PREFERENCES) {
      expect(resolveStoredMotionPreference(preference)).toBe(preference);
    }
    for (const raw of [null, undefined, '', 'on', 'off', 'FULL', ' reduced ']) {
      expect(resolveStoredMotionPreference(raw)).toBe('system');
    }
  });
});

describe('motion preference storage', () => {
  it('round-trips the choice', () => {
    stubWindow();
    saveMotionPreference('reduced');
    expect(loadMotionPreference()).toBe('reduced');
    saveMotionPreference('full');
    expect(loadMotionPreference()).toBe('full');
  });

  it('falls back to the OS for corrupt storage', () => {
    const store = stubWindow();
    store.set(STORAGE_KEY, '{"motion":"reduced"}');
    expect(loadMotionPreference()).toBe('system');
  });

  it('survives storage that throws', () => {
    stubWindow({ storageThrows: true });
    expect(() => saveMotionPreference('reduced')).not.toThrow();
    expect(loadMotionPreference()).toBe('system');
  });

  it('falls back without a browser', () => {
    expect(loadMotionPreference()).toBe('system');
    expect(osPrefersReducedMotion()).toBe(false);
  });

  it('reads the OS setting through matchMedia', () => {
    stubWindow({ reduced: true });
    expect(osPrefersReducedMotion()).toBe(true);
    stubWindow({ reduced: false });
    expect(osPrefersReducedMotion()).toBe(false);
    stubWindow({ withoutMatchMedia: true });
    expect(osPrefersReducedMotion()).toBe(false);
  });
});

describe('effective root attribute', () => {
  it('follows the OS while the choice is System', () => {
    stubWindow({ reduced: true });
    saveMotionPreference('system');
    expect(renderProbe()).toContain('data-motion="reduced"');

    stubWindow({ reduced: false });
    saveMotionPreference('system');
    expect(renderProbe()).toContain('data-motion="full"');
  });

  it('lets a pinned choice win over the OS', () => {
    stubWindow({ reduced: true });
    saveMotionPreference('full');
    expect(renderProbe()).toContain('data-motion="full"');
    expect(renderProbe()).toContain('data-preference="full"');

    stubWindow({ reduced: false });
    saveMotionPreference('reduced');
    expect(renderProbe()).toContain('data-motion="reduced"');
  });

  it('reports full motion without a browser', () => {
    expect(renderProbe()).toContain('data-motion="full"');
  });
});
