export type YouTubeViewportVariant = 'docked' | 'floating' | 'hidden';

export interface YouTubeViewportProps {
  /** Persistent container; the YouTube player is mounted into it exactly once. */
  containerRef: React.RefObject<HTMLDivElement | null>;
  variant: YouTubeViewportVariant;
  title?: string;
}

const VARIANT_CLASS: Record<YouTubeViewportVariant, string> = {
  docked: 'relative h-full w-full',
  floating: 'fixed bottom-4 right-4 z-30 h-56 w-[22rem] shadow-2xl ring-1 ring-slate-700',
  hidden: 'pointer-events-none fixed bottom-4 right-4 z-30 h-0 w-0 overflow-hidden opacity-0',
};

/**
 * Option 1 hybrid viewport: a single persistent DOM container for the YouTube
 * iframe. Layout changes (dock / float / hide) are pure CSS class swaps, so the
 * player element is never unmounted and playback, audio and clock continuity
 * survive every panel, camera-mode and layout transition.
 */
export function YouTubeViewport({ containerRef, variant, title = 'Reference film' }: YouTubeViewportProps) {
  return (
    <div
      className={`overflow-hidden bg-black ${VARIANT_CLASS[variant]}`}
      data-youtube-variant={variant}
      aria-hidden={variant === 'hidden'}
    >
      <div ref={containerRef} className="h-full w-full" title={title} />
    </div>
  );
}
