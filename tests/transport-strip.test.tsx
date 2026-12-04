import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { TransportStrip } from '../src/ui/TransportStrip';

function renderStrip(overrides: Record<string, unknown> = {}): string {
  return renderToStaticMarkup(
    <TransportStrip
      driverRef={{ current: null }}
      isPlaying={false}
      playbackRate={1}
      timestampSec={3}
      durationSec={68.5}
      onTogglePlay={() => {}}
      onStepFrames={() => {}}
      onSetPlaybackRate={() => {}}
      onSeek={() => {}}
      {...overrides}
    />,
  );
}

describe('transport strip', () => {
  it('carries the master-clock controls and one scrub track', () => {
    const html = renderStrip();
    expect(html).toContain('aria-label="Play"');
    expect(html).toContain('aria-label="Step back one frame"');
    expect(html).toContain('aria-label="Step forward one frame"');
    expect(html).toContain('aria-label="Playback rate"');
    expect(html.match(/data-transport-track="true"/g)?.length).toBe(1);
    expect(html).toContain('00:03.00');
    expect(html).toContain('01:08.50');
  });

  it('offers Pause while the film is playing', () => {
    expect(renderStrip({ isPlaying: true })).toContain('aria-label="Pause"');
  });

  it('presses exactly the active playback rate', () => {
    const html = renderStrip({ playbackRate: 1.5 });
    expect(html.match(/aria-pressed="true"/g)?.length).toBe(1);
    expect(html.split('aria-pressed="true"')[1]).toContain('1.5×');
  });
});
