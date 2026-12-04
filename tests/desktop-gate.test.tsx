import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { DesktopOnlyGate } from '../src/ui/DesktopOnlyGate';

interface MediaStub {
  matches: boolean;
  addEventListener: () => void;
  removeEventListener: () => void;
}

/** Stubs `window.matchMedia` so the gate can be exercised without a browser. */
function stubWindow(wide: boolean, coarsePointer = false): void {
  const stub = {
    matchMedia: (query: string): MediaStub => ({
      matches: query.includes('min-width') ? wide : coarsePointer,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  };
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

  it('shows the notice with a copyable placeholder link and never mounts the app on a narrow viewport', () => {
    stubWindow(false);
    const html = renderToStaticMarkup(
      <DesktopOnlyGate>
        <div data-app="observatory">app</div>
      </DesktopOnlyGate>,
    );
    expect(html).toContain('desktop observatory');
    expect(html).toContain('https://example.com/frequency-over-force');
    expect(html).toContain('Copy link');
    expect(html).not.toContain('data-app="observatory"');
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
