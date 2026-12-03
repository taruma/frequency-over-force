/** Auto-follow stays out of the way for this long after the user scrolls manually. */
export const AUTO_SCROLL_YIELD_MS = 2500;

/** A scroll only counts as user-initiated when real input preceded it this recently. */
export const USER_INPUT_WINDOW_MS = 1500;

/**
 * True when a scroll event should be attributed to the user rather than to layout
 * shifts or our own smooth auto-scroll.
 */
export function isUserScrollAttributable(
  nowMs: number,
  lastUserInputMs: number,
  programmaticScroll: boolean,
): boolean {
  if (programmaticScroll) return false;
  return nowMs - lastUserInputMs <= USER_INPUT_WINDOW_MS;
}

/** True while auto-follow must stay suspended so the user can inspect freely. */
export function isAutoScrollSuppressed(nowMs: number, lastUserScrollMs: number): boolean {
  return nowMs - lastUserScrollMs < AUTO_SCROLL_YIELD_MS;
}
