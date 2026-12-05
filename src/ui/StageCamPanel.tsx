import type { RefObject } from 'react';
import type { StageFrame, StageScore } from '../core/stage/types';
import { StageCamMonitorCanvas } from '../stage/StageCamMonitorCanvas';
import type { FigureLook, StageLook } from '../stage/textured/stageLook';
import { HudPanel } from './HudPanel';
import {
  STAGECAM_MIN_W,
  resizeStageCamRect,
  stageCamHeightFor,
  type HudBounds,
  type HudRect,
} from './hudLayout';
import { CameraIcon } from './icons';

export interface StageCamPanelProps {
  rect: HudRect;
  bounds: HudBounds;
  onCommit: (next: HudRect) => void;
  /** The chrome every window shares: the shared opacity slider, reset and hide. */
  opacity: number;
  onOpacityChange: (percent: number) => void;
  onReset: () => void;
  onClose: () => void;
  score: StageScore;
  frameRef: RefObject<StageFrame>;
  uiFrame: StageFrame;
  isPlaying: boolean;
  look: StageLook;
  figureLook: FigureLook;
}

/**
 * Floating Stage Cam monitor window: draggable by its title bar and resizable from all four
 * corners, with the picture held at 16:9. It shows the stage camera whatever the main diorama
 * is doing, so the observer can stay in Orbit or Scripted while the shot plays.
 *
 * Unlike the film window it holds nothing that must survive being hidden, so the app shell
 * mounts it only while it is shown: hiding it releases the whole second WebGL context.
 */
export function StageCamPanel({
  rect,
  bounds,
  onCommit,
  opacity,
  onOpacityChange,
  onReset,
  onClose,
  score,
  frameRef,
  uiFrame,
  isPlaying,
  look,
  figureLook,
}: StageCamPanelProps) {
  return (
    <HudPanel
      panelId="stagecam"
      rect={rect}
      bounds={bounds}
      minWidth={STAGECAM_MIN_W}
      minHeight={stageCamHeightFor(STAGECAM_MIN_W)}
      resizable
      resize={(origin, handle, dx, _dy, stageBounds) =>
        resizeStageCamRect(origin, handle, dx, stageBounds)
      }
      onCommit={onCommit}
      className="z-30"
      bodyClassName="bg-app"
      icon={<CameraIcon className="h-3.5 w-3.5" />}
      title="Stage camera"
      opacity={opacity}
      onOpacityChange={onOpacityChange}
      onReset={onReset}
      onClose={onClose}
    >
      <StageCamMonitorCanvas
        score={score}
        frameRef={frameRef}
        uiFrame={uiFrame}
        isPlaying={isPlaying}
        look={look}
        figureLook={figureLook}
      />
    </HudPanel>
  );
}
