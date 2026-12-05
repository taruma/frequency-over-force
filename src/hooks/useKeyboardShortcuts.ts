import { useEffect, useRef } from 'react';
import type { CameraViewMode } from '../core/stage';

export type ShortcutAction =
  | { kind: 'toggle-play' }
  | { kind: 'step'; frames: number }
  | { kind: 'seek-relative'; deltaSec: number }
  | { kind: 'reset-view' }
  | { kind: 'camera-mode'; mode: CameraViewMode }
  | { kind: 'toggle-film' }
  | { kind: 'toggle-stagecam' }
  | { kind: 'toggle-hud' }
  | { kind: 'clear-selection' };

export interface ShortcutEventLike {
  key: string;
  code: string;
  shiftKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  target: EventTarget | null;
}

/** True when the event came from a text entry surface, where single-key shortcuts must not fire. */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as {
    tagName?: string;
    isContentEditable?: boolean;
  };
  const tag = (el.tagName ?? '').toUpperCase();
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    el.isContentEditable === true
  );
}

/**
 * Pure shortcut resolver. Returns null for anything that must not be handled:
 * typing inside an input, browser/OS modifier combinations, and unbound keys.
 */
export function resolveShortcut(event: ShortcutEventLike): ShortcutAction | null {
  if (isEditableTarget(event.target)) return null;
  if (event.ctrlKey || event.metaKey || event.altKey) return null;

  if (event.code === 'Space' || event.key === ' ') return { kind: 'toggle-play' };
  if (event.key === '[') return { kind: 'step', frames: -1 };
  if (event.key === ']') return { kind: 'step', frames: 1 };
  if (event.key === 'ArrowLeft') {
    return { kind: 'seek-relative', deltaSec: event.shiftKey ? -5 : -1 };
  }
  if (event.key === 'ArrowRight') {
    return { kind: 'seek-relative', deltaSec: event.shiftKey ? 5 : 1 };
  }
  if (event.key === '1') return { kind: 'camera-mode', mode: 'scripted' };
  if (event.key === '2') return { kind: 'camera-mode', mode: 'free' };
  if (event.key === '3') return { kind: 'camera-mode', mode: 'stage-pov' };
  if (event.key === 'r' || event.key === 'R') return { kind: 'reset-view' };
  if (event.key === 'v' || event.key === 'V') return { kind: 'toggle-film' };
  if (event.key === 'c' || event.key === 'C') return { kind: 'toggle-stagecam' };
  if (event.key === 'h' || event.key === 'H') return { kind: 'toggle-hud' };
  if (event.key === 'Escape') return { kind: 'clear-selection' };
  return null;
}

export interface ShortcutHandlers {
  onTogglePlay: () => void;
  onStepFrames: (frames: number) => void;
  onSeekRelative: (deltaSec: number) => void;
  /** R: cut to the fixed front view in Free Orbit. */
  onResetView: () => void;
  onSetCameraMode: (mode: CameraViewMode) => void;
  onToggleFilm: () => void;
  /** C: show or hide the Stage Cam monitor window. */
  onToggleStageCam: () => void;
  onToggleHud: () => void;
  /** Escape: drop the current 3D selection. */
  onClearSelection: () => void;
}

/** Binds the observatory's single-key shortcuts, guarded against text entry. */
export function useKeyboardShortcuts(handlers: ShortcutHandlers): void {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const action = resolveShortcut(event);
      if (!action) return;
      event.preventDefault();
      const current = handlersRef.current;
      switch (action.kind) {
        case 'toggle-play':
          current.onTogglePlay();
          break;
        case 'step':
          current.onStepFrames(action.frames);
          break;
        case 'seek-relative':
          current.onSeekRelative(action.deltaSec);
          break;
        case 'reset-view':
          current.onResetView();
          break;
        case 'camera-mode':
          current.onSetCameraMode(action.mode);
          break;
        case 'toggle-film':
          current.onToggleFilm();
          break;
        case 'toggle-stagecam':
          current.onToggleStageCam();
          break;
        case 'toggle-hud':
          current.onToggleHud();
          break;
        case 'clear-selection':
          current.onClearSelection();
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
