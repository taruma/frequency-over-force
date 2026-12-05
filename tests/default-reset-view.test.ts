import { describe, expect, it } from 'vitest';
import { readRepoFile, stripComments } from './helpers/sourceText';

const read = (relativePath: string): string => stripComments(readRepoFile(relativePath));

/**
 * A refresh must open in the state Reset view produces: Free Orbit at the fixed front
 * view, not the scripted observer. The loop opens in Free Orbit and the first reset
 * request is already pending, so the rig applies the front view before the first paint.
 */
describe('default view on load', () => {
  it('opens the frame loop in Free Orbit', () => {
    expect(read('src/app/ObservatoryApp.tsx')).toContain("{ initialCameraMode: 'free' }");
    expect(read('src/hooks/useStageFrameLoop.ts')).toContain('options.initialCameraMode ?? ');
  });

  it('asks the camera rig for the reset view on the first paint', () => {
    const app = read('src/app/ObservatoryApp.tsx');
    expect(app).toContain('useState<{ seq: number } | null>({ seq: 1 })');
    expect(app).toContain("setCameraMode('free')");
  });

  it('lets the reset request win over the mount pose', () => {
    const rig = read('src/stage/ObserverCameraRig.tsx');
    expect(rig).toContain('if (lastResetSeqRef.current > 0) return;');
  });
});
