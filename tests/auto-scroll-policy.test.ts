import { describe, expect, it } from 'vitest';
import {
  AUTO_SCROLL_YIELD_MS,
  USER_INPUT_WINDOW_MS,
  isAutoScrollSuppressed,
  isUserScrollAttributable,
} from '../src/ui/autoScrollPolicy';

describe('auto-scroll yield policy', () => {
  it('attributes a scroll to the user only after real input', () => {
    expect(isUserScrollAttributable(1000, 900, false)).toBe(true);
    expect(isUserScrollAttributable(1000, 1000 - USER_INPUT_WINDOW_MS - 1, false)).toBe(false);
  });

  it('never attributes a scroll during a programmatic auto-scroll', () => {
    expect(isUserScrollAttributable(1000, 999, true)).toBe(false);
  });

  it('suppresses auto-follow inside the yield window and resumes after it', () => {
    expect(isAutoScrollSuppressed(1000, 1000)).toBe(true);
    expect(isAutoScrollSuppressed(1000 + AUTO_SCROLL_YIELD_MS - 1, 1000)).toBe(true);
    expect(isAutoScrollSuppressed(1000 + AUTO_SCROLL_YIELD_MS, 1000)).toBe(false);
  });

  it('never suppresses auto-follow before the user has scrolled', () => {
    expect(isAutoScrollSuppressed(5000, Number.NEGATIVE_INFINITY)).toBe(false);
  });
});
