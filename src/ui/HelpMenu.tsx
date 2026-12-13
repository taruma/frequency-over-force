import { useCallback, useEffect, useId, useRef, useState, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import ReactMarkdown, { type Components } from 'react-markdown';
import helpMarkdown from '../../docs/HELP.md?raw';
import { CloseIcon, HelpIcon } from './icons';
import { UI_TOKENS } from './tokens';

/**
 * The help document is a plain Markdown file, bundled at build time with Vite's
 * `?raw` import, so the modal never fetches anything and works offline. It is
 * CommonMark only: no table syntax, because that would need a second plugin.
 */
const HELP_COMPONENTS: Components = {
  h1: ({ children }) => (
    <h1 className="font-serif text-lg font-bold tracking-tight text-text-main">{children}</h1>
  ),
  h2: ({ children }) => (
    <h2 className="mt-5 mb-1.5 text-heading font-bold text-text-main">{children}</h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-3 mb-1 text-sm font-semibold text-text-main">{children}</h3>
  ),
  p: ({ children }) => (
    <p className="my-2 text-sm leading-relaxed text-text-body">{children}</p>
  ),
  ul: ({ children }) => (
    <ul className="my-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-text-body">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="my-2 list-decimal space-y-1 pl-5 text-sm leading-relaxed text-text-body">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="marker:text-text-faint">{children}</li>,
  strong: ({ children }) => <strong className="font-semibold text-text-main">{children}</strong>,
  em: ({ children }) => <em className="italic">{children}</em>,
  a: ({ children, href }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="font-medium text-text-main underline decoration-border-control underline-offset-2"
    >
      {children}
    </a>
  ),
  /** Inline code is how the document writes key caps and values, so it reads as a key cap. */
  code: ({ children }) => (
    <code className="rounded border border-border-control bg-surface-subtle px-1 font-mono text-xs text-text-body">
      {children}
    </code>
  ),
  pre: ({ children }) => (
    <pre className="my-2 overflow-x-auto rounded-lg border border-border-main bg-surface-subtle p-3 font-mono text-xs leading-relaxed text-text-body">
      {children}
    </pre>
  ),
  hr: () => <hr className="my-4 border-t border-border-subtle" />,
  blockquote: ({ children }) => (
    <blockquote className="my-2 border-l-2 border-border-main pl-3 text-text-muted">
      {children}
    </blockquote>
  ),
};

/** Everything Tab can reach inside the dialog. */
const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Keeps Tab and Shift+Tab inside the open dialog, so focus never leaves for the HUD behind it. */
function keepFocusInside(event: globalThis.KeyboardEvent, root: HTMLElement | null): void {
  if (!root) return;
  const nodes = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE));
  if (nodes.length === 0) {
    event.preventDefault();
    return;
  }
  const first = nodes[0];
  const last = nodes[nodes.length - 1];
  const active = document.activeElement;
  const outside = !active || !root.contains(active);
  if (event.shiftKey) {
    if (outside || active === first) {
      event.preventDefault();
      last.focus();
    }
    return;
  }
  if (outside || active === last) {
    event.preventDefault();
    first.focus();
  }
}

export interface HelpDialogProps {
  /** Id the trigger points at with `aria-controls`. */
  id?: string;
  onClose: () => void;
}

/**
 * The help modal: the bundled Markdown document in a centred window over a scrim.
 *
 * It is rendered in a portal on `document.body`, so it sits above the header and
 * every HUD window, and it takes the pointer and the keyboard while it is open:
 * a press on the scrim closes it, Escape closes it without also clearing the 3D
 * selection, Tab stays inside, and the app's single-key shortcuts never fire
 * behind it. Nothing underneath is unmounted, so the film host and the clock
 * carry on.
 */
export function HelpDialog({ id, onClose }: HelpDialogProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key === 'Tab') {
        keepFocusInside(event, dialogRef.current);
        return;
      }
      // The capture phase runs before the global shortcut listener, so an open
      // dialog owns every other key instead of playing, seeking or hiding panels.
      event.stopPropagation();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  return (
    <div
      onClick={onClose}
      className={'fixed inset-0 z-50 flex items-center justify-center bg-overlay-bg p-6 ' + UI_TOKENS.motion.enterFade}
    >
      <div
        ref={dialogRef}
        id={id}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-help-dialog="true"
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border-main bg-surface shadow-overlay"
      >
        <header className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-border-subtle bg-surface-subtle px-3">
          <h2 id={titleId} className={UI_TOKENS.layout.sectionTitleMini}>
            Help
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            title="Close help"
            aria-label="Close help"
            className={UI_TOKENS.button.headerIcon}
          >
            <CloseIcon className="h-3.5 w-3.5" />
          </button>
        </header>

        <div className="auteur-pane-scroll min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <ReactMarkdown components={HELP_COMPONENTS}>{helpMarkdown}</ReactMarkdown>
        </div>
      </div>
    </div>
  );
}

/**
 * The header's help button, and the dialog it opens. It owns its own open state,
 * so the header and the app shell stay untouched by it.
 *
 * Closing hands the keyboard back the way the popovers do: a pointer user gets no
 * focused trigger (a focused button would swallow the Space play shortcut), a
 * keyboard user gets focus back on the button they opened.
 */
export function HelpMenu() {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const openedByPointerRef = useRef(false);
  const dialogId = useId();

  const close = useCallback(() => {
    setOpen(false);
    if (openedByPointerRef.current) triggerRef.current?.blur();
    else triggerRef.current?.focus();
  }, []);

  const openDialog = (event: MouseEvent<HTMLButtonElement>) => {
    // A click with a count is a pointer press; keyboard activation reports 0.
    openedByPointerRef.current = (event.detail ?? 0) > 0;
    setOpen(true);
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        onClick={openDialog}
        title="Help"
        aria-label="Help"
        className={open ? UI_TOKENS.button.helpPillActive : UI_TOKENS.button.helpPill}
      >
        <HelpIcon className="h-4 w-4" />
      </button>

      {open && typeof document !== 'undefined' &&
        createPortal(<HelpDialog id={dialogId} onClose={close} />, document.body)}
    </>
  );
}
