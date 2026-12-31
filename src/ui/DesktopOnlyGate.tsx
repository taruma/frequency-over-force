import { useEffect, useState, type ReactNode } from 'react';
import { UI_TOKENS } from './tokens';

/**
 * Fallback for the rare case where no document URL is available (server
 * rendering and tests). In a browser the notice links to the page the visitor is
 * already on, so the desktop URL is correct on whatever host serves the app and
 * no deployment URL is hard-coded.
 */
const FALLBACK_LINK = 'https://example.com/frequency-over-force';

/** The URL to open on a desktop browser: the current page, or the fallback. */
function desktopLink(): string {
  const href = typeof window === 'undefined' ? undefined : window.location?.href;
  return typeof href === 'string' && href.length > 0 ? href : FALLBACK_LINK;
}

const WIDE_QUERY = '(min-width: 1024px)';
const TOUCH_QUERY = '(pointer: coarse) and (max-width: 1366px)';

function isDesktopViewport(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
  return window.matchMedia(WIDE_QUERY).matches && !window.matchMedia(TOUCH_QUERY).matches;
}

function useIsDesktopViewport(): boolean {
  const [isDesktop, setIsDesktop] = useState(isDesktopViewport);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const wide = window.matchMedia(WIDE_QUERY);
    const touch = window.matchMedia(TOUCH_QUERY);
    const sync = () => setIsDesktop(wide.matches && !touch.matches);
    sync();
    wide.addEventListener('change', sync);
    touch.addEventListener('change', sync);
    return () => {
      wide.removeEventListener('change', sync);
      touch.removeEventListener('change', sync);
    };
  }, []);

  return isDesktop;
}

async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Clipboard API can be blocked; fall through to the legacy path.
  }
  try {
    const field = document.createElement('textarea');
    field.value = value;
    field.setAttribute('readonly', '');
    field.style.position = 'fixed';
    field.style.opacity = '0';
    document.body.appendChild(field);
    field.select();
    const copied = document.execCommand('copy');
    document.body.removeChild(field);
    return copied;
  } catch {
    return false;
  }
}

/**
 * The observatory is desktop-only: it needs a wide viewport and a precise
 * pointer for 3D orbit, scrubbing and panel dragging. On phones and tablets it
 * renders only this notice, so the WebGL stage and the YouTube player are never
 * mounted on a device that cannot use them.
 */
export function DesktopOnlyGate({ children }: { children: ReactNode }) {
  const isDesktop = useIsDesktopViewport();
  const [copied, setCopied] = useState(false);
  const link = desktopLink();

  if (isDesktop) return <>{children}</>;

  const handleCopy = async () => {
    const ok = await copyText(link);
    setCopied(ok);
    if (ok) window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-app px-6 py-10 text-text-main">
      <div className={UI_TOKENS.layout.card + ' w-full max-w-md px-6 py-7 text-center shadow-raised'}>
        <span
          aria-hidden="true"
          className="mx-auto mb-4 inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border-main bg-surface-subtle font-mono text-xs font-bold tracking-tight"
        >
          FoF
        </span>
        <h1 className="font-serif text-lg font-bold tracking-tight">
          Frequency Over Force is a desktop observatory
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-text-muted">
          The 3D stage, cue timeline and script reader need a wide screen with a mouse or
          trackpad. Open this link on a desktop browser to explore it.
        </p>

        <div className="mt-5 rounded-xl border border-border-main bg-surface-subtle px-3 py-2">
          <span className="block break-all font-mono text-normal text-text-body">
            {link}
          </span>
        </div>

        <button
          type="button"
          onClick={() => void handleCopy()}
          className={UI_TOKENS.button.primary + ' mx-auto mt-3 inline-flex items-center gap-1.5'}
        >
          {copied ? 'Copied' : 'Copy link'}
        </button>
      </div>
    </div>
  );
}
