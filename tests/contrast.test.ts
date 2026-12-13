import { describe, expect, it } from 'vitest';
import { DIORAMA_COLORS, SEMANTIC_COLORS } from '../src/design';
import { readRepoFile, stripComments } from './helpers/sourceText';

/**
 * Contrast of the declared palette: every text token must clear 4.5:1 on the
 * surfaces it can sit on, and every border, badge outline, marker and state
 * colour must clear 3:1. Pure maths over `src/design/palette.ts` — no DOM, no
 * stylesheet, no browser.
 *
 * The pairs below are the declaration. The last test fails when a token the
 * palette exposes as text or as a border is not covered by any pair, so a new
 * colour cannot slip in unchecked.
 */

const C: Record<string, string> = SEMANTIC_COLORS;

type Rgb = readonly [number, number, number];

function parseColor(value: string): { rgb: Rgb; alpha: number } {
  const trimmed = value.trim();
  if (trimmed.startsWith('#')) {
    const hex = trimmed.slice(1);
    const full = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex;
    return {
      rgb: [
        parseInt(full.slice(0, 2), 16),
        parseInt(full.slice(2, 4), 16),
        parseInt(full.slice(4, 6), 16),
      ],
      alpha: 1,
    };
  }
  const match = /^rgba?\(([^)]+)\)$/.exec(trimmed);
  if (!match) throw new Error('Unsupported colour: ' + value);
  const parts = match[1].split(',').map((part) => Number(part.trim()));
  return { rgb: [parts[0], parts[1], parts[2]], alpha: parts.length > 3 ? parts[3] : 1 };
}

/** A translucent colour laid over an opaque one, as the browser composites it. */
function composite(foreground: string, background: string): string {
  const f = parseColor(foreground);
  const b = parseColor(background);
  const mixed = [0, 1, 2].map((i) => f.rgb[i] * f.alpha + b.rgb[i] * (1 - f.alpha));
  return '#' + mixed.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}

function luminance([r, g, b]: Rgb): number {
  const channel = (value: number): number => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(parseColor(a).rgb), luminance(parseColor(b).rgb)].sort(
    (x, y) => y - x,
  );
  return (hi + 0.05) / (lo + 0.05);
}

interface Pair {
  label: string;
  fg: string;
  bg: string;
  target: number;
}

const LIGHT_SURFACES = ['--surface', '--surface-subtle', '--surface-muted', '--app-bg'] as const;
const ALL_SURFACES = [...LIGHT_SURFACES, '--surface-hover'] as const;

const BADGE_FAMILIES = [
  'phase-intent',
  'phase-logic',
  'phase-aesthetic',
  'phase-opening',
  'phase-execution',
  'phase-continuity',
  'phase-slate',
  'tok-tag',
  'tok-cam',
  'tok-ref',
  'tok-dial',
  'tok-foley',
  'tok-score',
  'tok-text',
] as const;

const pairs: Pair[] = [];
const add = (label: string, fg: string, bg: string, target: number): void => {
  pairs.push({ label, fg, bg, target });
};

// The text ramp on every surface it can sit on. `--text-faint` is never painted on
// a hover fill, so it is declared against the four resting surfaces only.
for (const token of ['--text-main', '--text-body', '--text-muted'] as const) {
  for (const surface of ALL_SURFACES) add(token + ' on ' + surface, C[token], C[surface], 4.5);
}
for (const surface of LIGHT_SURFACES) {
  add('--text-faint on ' + surface, C['--text-faint'], C[surface], 4.5);
}

// Buttons: their own text, and the primary fill against the surfaces around it.
add('--btn-primary-text on --btn-primary-bg', C['--btn-primary-text'], C['--btn-primary-bg'], 4.5);
add(
  '--btn-primary-text on --btn-primary-hover',
  C['--btn-primary-text'],
  C['--btn-primary-hover'],
  4.5,
);
add(
  '--btn-secondary-text on --btn-secondary-bg',
  C['--btn-secondary-text'],
  C['--btn-secondary-bg'],
  4.5,
);
add(
  '--btn-secondary-text on --btn-secondary-hover',
  C['--btn-secondary-text'],
  C['--btn-secondary-hover'],
  4.5,
);
add('--btn-primary-bg on --surface', C['--btn-primary-bg'], C['--surface'], 3);

// The header's help trigger: its own tint, never a cue category. Its text on its
// own fill, on the hover fill and on every surface it can sit on, and its outline
// on the same set.
add('--help-text on --help-bg', C['--help-text'], C['--help-bg'], 4.5);
add('--help-text on --surface-hover', C['--help-text'], C['--surface-hover'], 4.5);
add('--help-border on --help-bg', C['--help-border'], C['--help-bg'], 3);
add('--help-border on --surface-hover', C['--help-border'], C['--surface-hover'], 3);
for (const surface of LIGHT_SURFACES) {
  add('--help-text on ' + surface, C['--help-text'], C[surface], 4.5);
  add('--help-border on ' + surface, C['--help-border'], C[surface], 3);
}

// Danger.
add('--danger on --danger-bg', C['--danger'], C['--danger-bg'], 4.5);
add('--danger on --surface', C['--danger'], C['--surface'], 4.5);
add('--danger-border on --danger-bg', C['--danger-border'], C['--danger-bg'], 3);

// Phase badges and syntax tokens: their text on their own fill, and their outline
// on that fill and on every light surface (the timeline lanes reuse the outline).
for (const family of BADGE_FAMILIES) {
  const text = '--' + family + '-text';
  const bg = '--' + family + '-bg';
  const border = '--' + family + '-border';
  add(text + ' on ' + bg, C[text], C[bg], 4.5);
  add(border + ' on ' + bg, C[border], C[bg], 3);
  for (const surface of LIGHT_SURFACES) add(border + ' on ' + surface, C[border], C[surface], 3);
}

// Inline syntax colours, drawn straight onto the script surface.
for (const token of ['--tok-arrow', '--tok-speaker', '--tok-verb', '--tok-continuity'] as const) {
  for (const surface of ALL_SURFACES) add(token + ' on ' + surface, C[token], C[surface], 4.5);
}

// Script text over the translucent selection and source-match fills.
const selectionFill = composite(C['--selection-bg'], C['--surface']);
const matchFill = composite(C['--source-match-bg'], C['--surface']);
const activeMatchFill = composite(C['--source-match-active-bg'], C['--surface']);
add('--text-main on --selection-bg', C['--text-main'], selectionFill, 4.5);
add('--text-main on --source-match-bg', C['--text-main'], matchFill, 4.5);
add('--text-main on --source-match-active-bg', C['--text-main'], activeMatchFill, 4.5);

// Control, focus and state outlines.
for (const surface of LIGHT_SURFACES) {
  add('--border-control on ' + surface, C['--border-control'], C[surface], 3);
  add('--focus-ring on ' + surface, C['--focus-ring'], C[surface], 3);
  add('--source-match-border on ' + surface, C['--source-match-border'], C[surface], 3);
  add(
    '--source-match-active-border on ' + surface,
    C['--source-match-active-border'],
    C[surface],
    3,
  );
}
add('--source-match-border on --source-match-bg', C['--source-match-border'], matchFill, 3);
add(
  '--source-match-active-border on --source-match-active-bg',
  C['--source-match-active-border'],
  activeMatchFill,
  3,
);
add('--tok-rail-hover on --surface', C['--tok-rail-hover'], C['--surface'], 3);

// The 3D markers. A ground ring is drawn over the stage platform or the textured
// deck, both darker than any palette tone, and can overlap the backdrop and the
// floor pool; the grid lines are hairlines, not surfaces.
const DIORAMA_TONES = [DIORAMA_COLORS.bg, DIORAMA_COLORS.floorColor];
for (const tone of DIORAMA_TONES) {
  add('selection ring on ' + tone, DIORAMA_COLORS.selectionRing, tone, 3);
}

/** The hover ring's core and halo per look, read from the canvas source. */
function hoverRings(): Array<{ look: string; core: string; halo: string }> {
  const canvas = stripComments(readRepoFile('src/stage/DioramaCanvas.tsx'));
  const start = canvas.indexOf('const HOVER_RING_COLOR');
  const block = canvas.slice(start, canvas.indexOf('};', start));
  return [...block.matchAll(
    /(\w+):\s*\{\s*core:\s*SEMANTIC_COLORS\['(--[\w-]+)'\],\s*halo:\s*SEMANTIC_COLORS\['(--[\w-]+)'\]/g,
  )].map((match) => ({ look: match[1], core: C[match[2]], halo: C[match[3]] }));
}

describe('declared contrast', () => {
  it('keeps every declared pair at or above its target', () => {
    const failing = pairs
      .map((pair) => ({
        label: pair.label,
        ratio: Math.round(contrast(pair.fg, pair.bg) * 100) / 100,
        target: pair.target,
      }))
      .filter((entry) => entry.ratio < entry.target);
    expect(failing).toEqual([]);
  });

  it('gives the hover marker a readable edge on every diorama tone', () => {
    const rings = hoverRings();
    expect(rings.map((ring) => ring.look).sort()).toEqual(['blueprint', 'textured']);
    const failing: string[] = [];
    for (const ring of rings) {
      for (const tone of DIORAMA_TONES) {
        const best = Math.max(contrast(ring.core, tone), contrast(ring.halo, tone));
        if (best < 3) failing.push(ring.look + ' on ' + tone + ': ' + best.toFixed(2));
      }
    }
    expect(failing).toEqual([]);
  });

  it('covers every text and border token the palette exposes', () => {
    const foregrounds = new Set(pairs.map((pair) => pair.fg));
    const uncovered = Object.keys(SEMANTIC_COLORS)
      .filter((name) => name.endsWith('-text') || name.startsWith('--text-') || name.endsWith('-border'))
      .filter((name) => !foregrounds.has(C[name]));
    expect(uncovered).toEqual([]);
  });

  it('declares all fourteen badge families', () => {
    expect(BADGE_FAMILIES).toHaveLength(14);
    for (const family of BADGE_FAMILIES) {
      expect(pairs.some((pair) => pair.label === '--' + family + '-text on --' + family + '-bg')).toBe(
        true,
      );
    }
  });
});
