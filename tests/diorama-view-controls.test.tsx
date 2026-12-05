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
  it('is one horizontal row: reset, then the three camera views', () => {
    const html = renderControls();
    expect(html).toContain('data-view-controls="true"');
    expect(html).toContain('aria-label="Camera view"');
    expect(html).toContain('<span>Reset</span>');
    expect(html).toContain('<span>Scripted</span>');
    expect(html).toContain('<span>Orbit</span>');
    expect(html).toContain('<span>Stage</span>');
    expect(html).not.toContain('flex-col');
    // Reset plus three views — the header carries none of them.
    expect(html.split('<button').length - 1).toBe(4);
  });

  it('keeps every label to a single word at the smallest type step', () => {
    const html = renderControls();
    for (const label of ['Reset', 'Scripted', 'Orbit', 'Stage']) {
      expect(label).not.toContain(' ');
      expect(html).toContain('<span>' + label + '</span>');
    }
    expect(html).toContain('text-mini');
    expect(html).not.toContain('text-xs');
  });

  it('exposes the camera views as a pressed group, not a tablist', () => {
    const html = renderControls('free');
    expect(html).not.toContain('role="tablist"');
    expect(html.match(/aria-pressed="true"/g)?.length).toBe(1);
    expect(pressedLabel(html)).toBe('Orbit');
  });

  it('presses exactly the active view in every mode', () => {
    expect(pressedLabel(renderControls('scripted'))).toBe('Scripted');
    expect(pressedLabel(renderControls('free'))).toBe('Orbit');
    expect(pressedLabel(renderControls('stage-pov'))).toBe('Stage');
  });

  it('shows the shortcut inside every button: R, then 1 to 3 along the row', () => {
    const html = renderControls();
    const views = [
      ['Reset', 'R'],
      ['Scripted', '1'],
      ['Orbit', '2'],
      ['Stage', '3'],
    ] as const;
    for (const [label, key] of views) {
      const button = buttonWithLabel(html, label);
      expect(button).toContain('<kbd');
      expect(button).toContain('>' + key + '</kbd>');
    }
    expect(html.indexOf('<span>Reset</span>')).toBeLessThan(html.indexOf('<span>Scripted</span>'));
    expect(html.indexOf('<span>Scripted</span>')).toBeLessThan(html.indexOf('<span>Orbit</span>'));
    expect(html.indexOf('<span>Orbit</span>')).toBeLessThan(html.indexOf('<span>Stage</span>'));
  });

  it('keeps Reset available in every mode', () => {
    const modes: CameraViewMode[] = ['scripted', 'free', 'stage-pov'];
    for (const mode of modes) {
      const reset = buttonWithLabel(renderControls(mode), 'Reset');
      expect(reset).toBeDefined();
      expect(reset).not.toContain('disabled');
      expect(reset).toContain('title="Reset view');
    }
  });
});
