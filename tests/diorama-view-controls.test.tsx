import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { CameraViewMode } from '../src/core/stage';
import { DioramaViewControls } from '../src/ui/DioramaViewControls';

function renderControls(cameraMode: CameraViewMode = 'scripted'): string {
  return renderToStaticMarkup(
    <DioramaViewControls
      cameraMode={cameraMode}
      onSetCameraMode={() => {}}
      onResetView={() => {}}
    />,
  );
}

/** The label of the one button the group marks as pressed. */
function pressedLabel(html: string): string | null {
  const pressed = html.split('<button').find((part) => part.includes('aria-pressed="true"'));
  return pressed?.match(/<span>([^<]+)<\/span>/)?.[1] ?? null;
}

/** The markup of the one button carrying this label. */
function buttonWithLabel(html: string, label: string): string | undefined {
  return html.split('<button').find((part) => part.includes('<span>' + label + '</span>'));
}

describe('diorama view controls', () => {
  it('merges the camera view switch and Reset view into one stack', () => {
    const html = renderControls();
    expect(html).toContain('aria-label="Camera view"');
    expect(html).toContain('<span>Scripted</span>');
    expect(html).toContain('<span>Free Orbit</span>');
    expect(html).toContain('<span>Stage POV</span>');
    expect(html).toContain('<span>Reset view</span>');
    // Three views plus reset — the header carries none of them.
    expect(html.split('<button').length - 1).toBe(4);
  });

  it('exposes the camera views as a pressed group, not a tablist', () => {
    const html = renderControls('free');
    expect(html).not.toContain('role="tablist"');
    expect(html.match(/aria-pressed="true"/g)?.length).toBe(1);
    expect(pressedLabel(html)).toBe('Free Orbit');
  });

  it('presses exactly the active view in every mode', () => {
    expect(pressedLabel(renderControls('scripted'))).toBe('Scripted');
    expect(pressedLabel(renderControls('free'))).toBe('Free Orbit');
    expect(pressedLabel(renderControls('stage-pov'))).toBe('Stage POV');
  });

  it('shows the single-key shortcut inside each view button', () => {
    const html = renderControls();
    const views = [
      ['Scripted', '1'],
      ['Free Orbit', '2'],
      ['Stage POV', '3'],
    ] as const;
    for (const [label, key] of views) {
      const button = buttonWithLabel(html, label);
      expect(button).toContain('<kbd');
      expect(button).toContain('>' + key + '</kbd>');
    }
  });

  it('keeps Reset view available in every mode', () => {
    const modes: CameraViewMode[] = ['scripted', 'free', 'stage-pov'];
    for (const mode of modes) {
      const reset = buttonWithLabel(renderControls(mode), 'Reset view');
      expect(reset).toBeDefined();
      expect(reset).not.toContain('disabled');
      expect(reset).toContain('title="Reset to the home overview in Free Orbit"');
    }
  });
});
