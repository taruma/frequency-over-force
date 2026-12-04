import { describe, expect, it, vi } from 'vitest';
import type { StageScore } from '../src/core/stage/types';
import { getHoverTarget, setHoverTarget, subscribeHover } from '../src/stage/hoverChannel';
import { getPickableEntityIds, getPickableEntityLabels } from '../src/stage/pickableEntities';
import { CLICK_SLOP_PX, isClickGesture } from '../src/stage/pointerInteractions';
import { popoverOwnsKey } from '../src/ui/usePopover';
import { loadScore } from './helpers/loadSources';

describe('click versus orbit drag', () => {
  it('accepts a press that stayed within the slop', () => {
    expect(isClickGesture(0)).toBe(true);
    expect(isClickGesture(CLICK_SLOP_PX)).toBe(true);
  });

  it('rejects a drag that happened to end on the object it started on', () => {
    expect(isClickGesture(CLICK_SLOP_PX + 1)).toBe(false);
    expect(isClickGesture(240)).toBe(false);
    expect(isClickGesture(Number.NaN)).toBe(false);
  });
});

describe('hover channel', () => {
  it('publishes a target, ignores a repeat of the same id and clears', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeHover(listener);
    const mark = { id: 'mark', label: 'Mark', hint: 'Click to select' };
    const markAgain = { id: 'mark', label: 'Mark', hint: 'Click to select' };
    const desk = { id: 'desk', label: 'Lecture Desk', hint: 'Click to select' };

    setHoverTarget(mark);
    setHoverTarget(markAgain);
    expect(getHoverTarget()).toBe(mark);
    expect(listener).toHaveBeenCalledTimes(1);

    setHoverTarget(desk);
    expect(getHoverTarget()).toBe(desk);
    expect(listener).toHaveBeenLastCalledWith(desk);

    setHoverTarget(null);
    setHoverTarget(null);
    expect(getHoverTarget()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(3);

    unsubscribe();
    setHoverTarget(mark);
    expect(listener).toHaveBeenCalledTimes(3);
    setHoverTarget(null);
  });
});

describe('pickable entities', () => {
  it('keeps the entities the blocking or a shot uses in this film', () => {
    const ids = getPickableEntityIds(loadScore());
    expect([...ids].sort()).toEqual(['mark', 'metronome', 'robert']);
    expect(getPickableEntityLabels(loadScore())).toEqual(['Mark', 'Robert', 'Metronome']);
  });

  it('leaves set dressing out and copes with a score without blocking cues', () => {
    const score = {
      entities: [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
        { id: 'c', label: 'C' },
      ],
      blocking: [{ entityId: 'a' }],
      shots: [{ entities: { b: {} } }],
    } as unknown as StageScore;
    expect([...getPickableEntityIds(score)].sort()).toEqual(['a', 'b']);
    expect(getPickableEntityLabels(score)).toEqual(['A', 'B']);
  });

  it('finds nothing pickable in a score without blocking or shots', () => {
    const score = { entities: [], shots: [] } as unknown as StageScore;
    expect(getPickableEntityIds(score).size).toBe(0);
    expect(getPickableEntityLabels(score)).toEqual([]);
  });
});

describe('popover key isolation', () => {
  it('keeps only the keys a focused control activates with', () => {
    expect(popoverOwnsKey(' ', 'Space')).toBe(true);
    expect(popoverOwnsKey('Enter', 'Enter')).toBe(true);
    expect(popoverOwnsKey('Escape', 'Escape')).toBe(true);
  });

  it('lets every other single-key shortcut through', () => {
    for (const [key, code] of [
      ['ArrowRight', 'ArrowRight'],
      ['ArrowLeft', 'ArrowLeft'],
      ['1', 'Digit1'],
      ['2', 'Digit2'],
      ['3', 'Digit3'],
      ['h', 'KeyH'],
      ['v', 'KeyV'],
      ['[', 'BracketLeft'],
      [']', 'BracketRight'],
      ['Tab', 'Tab'],
    ]) {
      expect(popoverOwnsKey(key, code)).toBe(false);
    }
  });
});
