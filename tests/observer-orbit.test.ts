import { describe, expect, it } from 'vitest';
import { isObserverOrbitEnabled } from '../src/stage/observerOrbit';

describe('observer orbit availability', () => {
  it('lets the user move the view in Free Orbit, playing or paused', () => {
    expect(isObserverOrbitEnabled('free', false)).toBe(true);
    expect(isObserverOrbitEnabled('free', true)).toBe(true);
  });

  it('lets the user move the view in Scripted mode only while paused', () => {
    expect(isObserverOrbitEnabled('scripted', false)).toBe(true);
    expect(isObserverOrbitEnabled('scripted', true)).toBe(false);
  });

  it('keeps Stage POV locked to the film camera', () => {
    expect(isObserverOrbitEnabled('stage-pov', false)).toBe(false);
    expect(isObserverOrbitEnabled('stage-pov', true)).toBe(false);
  });
});
