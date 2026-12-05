import { describe, expect, it } from 'vitest';
import { readRepoFile, stripComments } from './helpers/sourceText';

/**
 * Source contract for the Stage Cam monitor: the second canvas is allowed, but only as a
 * reader of the single 60fps evaluator, gated on playback and cut off from the pointer.
 */
describe('Stage Cam monitor contract', () => {
  const monitor = stripComments(readRepoFile('src/stage/StageCamMonitorCanvas.tsx'));
  const rig = stripComments(readRepoFile('src/stage/StageCamViewRig.tsx'));
  const scene = stripComments(readRepoFile('src/stage/BlueprintStageScene.tsx'));
  const app = stripComments(readRepoFile('src/app/ObservatoryApp.tsx'));
  const panel = stripComments(readRepoFile('src/ui/StageCamPanel.tsx'));

  it('never evaluates the frame, so the diorama keeps the single evaluator', () => {
    expect(monitor).not.toContain('evaluateTick60fps');
    expect(monitor).not.toContain('FrameLoopTicker');
    expect(monitor).not.toContain('computeStageFrame');
    expect(rig).not.toContain('computeStageFrame');
  });

  it('gates its own loop on playback', () => {
    expect(monitor).toContain("frameloop={isPlaying ? 'always' : 'demand'}");
  });

  it('mounts the scene non-interactive, so nothing reaches the hover channel', () => {
    expect(monitor).toContain('interactive={false}');
    expect(scene).toContain('interactive && pickableEntityIds.has');
    expect(scene).toContain('const onSelect = interactive ? onSelectEntity : undefined;');
    expect(scene).toContain('const onFocus = interactive ? onFocusEntity : undefined;');
  });

  it('reads the stage camera through the allocation-free gate', () => {
    expect(rig).toContain('resolveGatedStateInto');
    expect(rig).not.toContain('resolveGatedState(');
  });

  it('is mounted only while it is shown, and only in Film & Diorama', () => {
    expect(app).toContain("view === 'film-diorama' && hudEnabled && visibility.stagecam");
    expect(app).toContain('<StageCamPanel');
  });

  it('is a resizable 16:9 picture window with the shared chrome', () => {
    expect(panel).toContain('resizeStageCamRect');
    expect(panel).toContain('resizable');
    expect(panel).toContain('onOpacityChange');
    expect(panel).toContain('onReset');
    expect(panel).toContain('onClose');
  });
});
