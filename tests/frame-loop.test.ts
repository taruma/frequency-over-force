import { describe, expect, it } from 'vitest';
import { loadScore } from './helpers/loadSources';
import { canReuseIdleStageFrame } from '../src/hooks/useStageFrameLoop';
import { formatTimecode } from '../src/ui/format';

const score = loadScore();
const otherScore = { ...score };

describe('idle frame reuse guard', () => {
  it('reuses the previous frame while paused with nothing changed', () => {
    expect(canReuseIdleStageFrame(false, false, 12, 12, score, score)).toBe(true);
  });

  it('re-evaluates while the driver is playing', () => {
    expect(canReuseIdleStageFrame(true, false, 12, 12, score, score)).toBe(false);
  });

  it('re-evaluates on a manual seek even at an unchanged timestamp', () => {
    expect(canReuseIdleStageFrame(false, true, 12, 12, score, score)).toBe(false);
  });

  it('re-evaluates when the timestamp moved', () => {
    expect(canReuseIdleStageFrame(false, false, 12.5, 12, score, score)).toBe(false);
  });

  it('re-evaluates when the score reference changed', () => {
    expect(canReuseIdleStageFrame(false, false, 12, 12, otherScore, score)).toBe(false);
  });
});

describe('timecode formatting', () => {
  it('formats seconds as MM:SS.cc', () => {
    expect(formatTimecode(0)).toBe('00:00.00');
    expect(formatTimecode(68.5)).toBe('01:08.50');
    expect(formatTimecode(12.345)).toBe('00:12.35');
  });

  it('clamps negative and non-finite input', () => {
    expect(formatTimecode(-5)).toBe('00:00.00');
    expect(formatTimecode(Number.NaN)).toBe('00:00.00');
  });
});
