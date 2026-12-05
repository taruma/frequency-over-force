import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { TransportStrip } from '../src/ui/TransportStrip';

function renderStrip(overrides: Record<string, unknown> = {}): string {
  return renderToStaticMarkup(
    <TransportStrip
      driverRef={{ current: null }}
      isPlaying={false}
      playbackRate={1}
      isMuted={false}
      timestampSec={3}
      durationSec={68.5}
      onTogglePlay={() => {}}
      onReplay={() => {}}
      onToggleMute={() => {}}
      onSetPlaybackRate={() => {}}
      onSeek={() => {}}
      {...overrides}
    />,
  );
}

describe('transport strip', () => {
  it('carries play, replay, speed, mute and one scrub track', () => {
    const html = renderStrip();
    expect(html).toContain('aria-label="Play"');
    expect(html).toContain('aria-label="Replay from the start"');
    expect(html).toContain('aria-label="Playback speed"');
    expect(html).toContain('aria-label="Mute"');
    expect(html.match(/data-transport-track="true"/g)?.length).toBe(1);
    expect(html.match(/data-transport-thumb="true"/g)?.length).toBe(1);
    expect(html).toContain('00:03.00');
    expect(html).toContain('01:08.50');
  });

  it('puts a playhead dot on the scrubber that never takes a click', () => {
    const html = renderStrip();
    const thumb = html.split('data-transport-thumb="true"')[1] ?? '';
    expect(thumb).toContain('pointer-events-none');
    expect(thumb).toContain('rounded-full');
  });

  it('docks the view row above the panel and drops it when compacted', () => {
    const row = <span data-view-row="true">views</span>;
    const expanded = renderStrip({ viewSlot: row });
    expect(expanded).toContain('data-view-row="true"');
    // Above the panel, not inside it.
    expect(expanded.indexOf('data-view-row="true"')).toBeLessThan(
      expanded.indexOf('data-transport-strip="true"'),
    );
    const compact = renderStrip({ compact: true, viewSlot: row });
    expect(compact).not.toContain('data-view-row="true"');
  });

  it('leaves frame stepping to the Details view', () => {
    const html = renderStrip();
    expect(html).not.toContain('Step back one frame');
    expect(html).not.toContain('Step forward one frame');
  });

  it('offers Pause while the film is playing', () => {
    expect(renderStrip({ isPlaying: true })).toContain('aria-label="Pause"');
  });

  it('shows the active rate on the speed trigger and keeps its menu closed', () => {
    const html = renderStrip({ playbackRate: 1.5 });
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('role="dialog"');
    expect(html).toContain('1.5×');
  });

  it('presses the mute button only while the film is muted', () => {
    const muted = renderStrip({ isMuted: true });
    expect(muted).toContain('aria-label="Unmute"');
    expect(muted).toContain('aria-pressed="true"');
    expect(renderStrip()).not.toContain('aria-pressed="true"');
  });

  it('compacts to the scrubber alone', () => {
    const compact = renderStrip({ compact: true });
    expect(compact).toContain('data-compact="true"');
    expect(compact.match(/data-transport-track="true"/g)?.length).toBe(1);
    expect(compact).not.toContain('aria-label="Play"');
    expect(compact).not.toContain('aria-label="Replay from the start"');
    expect(compact).not.toContain('aria-label="Playback speed"');
    expect(compact).not.toContain('aria-label="Mute"');
    expect(compact).toContain('aria-label="Show the playback controls"');
    // Still one seekable track with its dot, just a slimmer panel.
    expect(compact.match(/data-transport-thumb="true"/g)?.length).toBe(1);
    expect(compact).toContain('py-1');
  });

  it('offers the compact control while expanded', () => {
    const html = renderStrip();
    expect(html).toContain('data-compact="false"');
    expect(html).toContain('aria-label="Compact to the scrubber"');
    expect(html).not.toContain('aria-label="Show the playback controls"');
  });
});
