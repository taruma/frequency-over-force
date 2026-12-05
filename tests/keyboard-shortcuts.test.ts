import { describe, expect, it } from 'vitest';
import { isEditableTarget, resolveShortcut } from '../src/hooks/useKeyboardShortcuts';
import type { ShortcutEventLike } from '../src/hooks/useKeyboardShortcuts';

function event(overrides: Partial<ShortcutEventLike> = {}): ShortcutEventLike {
  return {
    key: '',
    code: '',
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    target: { tagName: 'BODY' } as unknown as EventTarget,
    ...overrides,
  };
}

describe('keyboard shortcuts (Phase 5 gate)', () => {
  it('binds transport keys', () => {
    expect(resolveShortcut(event({ code: 'Space', key: ' ' }))).toEqual({ kind: 'toggle-play' });
    expect(resolveShortcut(event({ key: '[' }))).toEqual({ kind: 'step', frames: -1 });
    expect(resolveShortcut(event({ key: ']' }))).toEqual({ kind: 'step', frames: 1 });
  });

  it('binds arrow seeks with a shift variant', () => {
    expect(resolveShortcut(event({ key: 'ArrowLeft' }))).toEqual({
      kind: 'seek-relative',
      deltaSec: -1,
    });
    expect(resolveShortcut(event({ key: 'ArrowRight', shiftKey: true }))).toEqual({
      kind: 'seek-relative',
      deltaSec: 5,
    });
  });

  it('binds reset view to R and the camera modes to 1, 2 and 3', () => {
    expect(resolveShortcut(event({ key: '1' }))).toEqual({
      kind: 'camera-mode',
      mode: 'scripted',
    });
    expect(resolveShortcut(event({ key: '2' }))).toEqual({ kind: 'camera-mode', mode: 'free' });
    expect(resolveShortcut(event({ key: '3' }))).toEqual({
      kind: 'camera-mode',
      mode: 'stage-pov',
    });
    expect(resolveShortcut(event({ key: 'r' }))).toEqual({ kind: 'reset-view' });
    expect(resolveShortcut(event({ key: 'R' }))).toEqual({ kind: 'reset-view' });
    expect(resolveShortcut(event({ key: '4' }))).toBeNull();
    expect(resolveShortcut(event({ key: 'v' }))).toEqual({ kind: 'toggle-film' });
    expect(resolveShortcut(event({ key: 'H' }))).toEqual({ kind: 'toggle-hud' });
  });

  it('binds the film and stage camera windows to V and C', () => {
    expect(resolveShortcut(event({ key: 'v' }))).toEqual({ kind: 'toggle-film' });
    expect(resolveShortcut(event({ key: 'V' }))).toEqual({ kind: 'toggle-film' });
    expect(resolveShortcut(event({ key: 'c' }))).toEqual({ kind: 'toggle-stagecam' });
    expect(resolveShortcut(event({ key: 'C' }))).toEqual({ kind: 'toggle-stagecam' });
  });

  it('ignores keys typed into inputs, textareas, selects and editable nodes', () => {
    for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT']) {
      const target = { tagName } as unknown as EventTarget;
      expect(isEditableTarget(target)).toBe(true);
      expect(resolveShortcut(event({ code: 'Space', key: ' ', target }))).toBeNull();
      expect(resolveShortcut(event({ key: ']', target }))).toBeNull();
    }
    const editable = { tagName: 'DIV', isContentEditable: true } as unknown as EventTarget;
    expect(isEditableTarget(editable)).toBe(true);
    expect(resolveShortcut(event({ key: '[', target: editable }))).toBeNull();
  });

  it('ignores browser and OS modifier combinations', () => {
    expect(resolveShortcut(event({ key: ']', ctrlKey: true }))).toBeNull();
    expect(resolveShortcut(event({ key: 'h', metaKey: true }))).toBeNull();
    expect(resolveShortcut(event({ key: 'ArrowLeft', altKey: true }))).toBeNull();
  });

  it('ignores unbound keys', () => {
    expect(resolveShortcut(event({ key: 'q' }))).toBeNull();
    expect(resolveShortcut(event({ key: 'Enter' }))).toBeNull();
  });
});
