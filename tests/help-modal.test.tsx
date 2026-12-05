import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { HelpDialog, HelpMenu } from '../src/ui/HelpMenu';
import { readRepoFile } from './helpers/sourceText';

const help = readRepoFile('docs/HELP.md');

function renderDialog(): string {
  return renderToStaticMarkup(<HelpDialog onClose={() => {}} />);
}

describe('help modal', () => {
  it('renders the bundled Markdown document as a modal dialog', () => {
    const html = renderDialog();
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('How to use the observatory');
    expect(html).toContain('aria-label="Close help"');
  });

  it('carries every section heading of the document', () => {
    const html = renderDialog();
    const headings = [...help.matchAll(/^##\s+(.+)$/gm)].map((match) => match[1]);
    expect(headings.length).toBeGreaterThan(4);
    for (const heading of headings) expect(html).toContain(heading);
  });

  it('writes key caps as inline code, and the document uses no table syntax', () => {
    const html = renderDialog();
    expect(html).toContain('<code');
    expect(html).toContain('Space');
    // Tables need a GFM plugin this app does not ship, so the document must not use them.
    expect(help).not.toMatch(/^\s*\|/m);
  });

  it('keeps the trigger closed until it is pressed', () => {
    const html = renderToStaticMarkup(<HelpMenu />);
    expect(html).toContain('aria-label="Help"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('role="dialog"');
  });
});
