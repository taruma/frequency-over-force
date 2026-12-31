import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { DesktopOnlyGate } from '../src/ui/DesktopOnlyGate';

interface MediaStub {
  matches: boolean;
  addEventListener: () => void;
  removeEventListener: () => void;
}

/**
 * Stubs `window.matchMedia` (and optionally `window.location`) so the gate can be
 * exercised without a browser.
 */
function stubWindow(wide: boolean, coarsePointer = false, href?: string): void {
  const stub: Record<string, unknown> = {
    matchMedia: (query: string): MediaStub => ({
      matches: query.includes('min-width') ? wide : coarsePointer,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  };
  if (href !== undefined) stub.location = { href };
  (globalThis as unknown as { window?: unknown }).window = stub;
}

afterEach(() => {
  delete (globalThis as unknown as { window?: unknown }).window;
});

describe('desktop-only gate', () => {
  it('renders the observatory on a wide viewport with a fine pointer', () => {
    stubWindow(true);
    const html = renderToStaticMarkup(
      <DesktopOnlyGate>
        <div data-app="observatory">app</div>
      </DesktopOnlyGate>,
    );
    expect(html).toContain('data-app="observatory"');
    expect(html).not.toContain('desktop observatory');
  });

  it('shows the notice with a copyable link and never mounts the app on a narrow viewport', () => {
    stubWindow(false);
    const html = renderToStaticMarkup(
      <DesktopOnlyGate>
        <div data-app="observatory">app</div>
      </DesktopOnlyGate>,
    );
    expect(html).toContain('desktop observatory');
    expect(html).toContain('Copy link');
    expect(html).not.toContain('data-app="observatory"');
  });

  it('links to the page the visitor is on, so no deployment URL is hard-coded', () => {
    stubWindow(false, false, 'https://observatory.example/frequency-over-force?x=1');
    const html = renderToStaticMarkup(
      <DesktopOnlyGate>
        <div data-app="observatory">app</div>
      </DesktopOnlyGate>,
    );
    expect(html).toContain('https://observatory.example/frequency-over-force?x=1');
    expect(html).not.toContain('https://example.com/frequency-over-force');
  });

  it('falls back to a static link when no document URL is available', () => {
    stubWindow(false);
    const html = renderToStaticMarkup(
      <DesktopOnlyGate>
        <div data-app="observatory">app</div>
      </DesktopOnlyGate>,
    );
    expect(html).toContain('https://example.com/frequency-over-force');
  });

  it('also blocks a wide touch device', () => {
    stubWindow(true, true);
    const html = renderToStaticMarkup(
      <DesktopOnlyGate>
        <div data-app="observatory">app</div>
      </DesktopOnlyGate>,
    );
    expect(html).toContain('desktop observatory');
    expect(html).not.toContain('data-app="observatory"');
  });
});