import { describe, expect, it } from 'vitest';
import {
  DIORAMA_COLORS,
  DIORAMA_OPACITIES,
  SEMANTIC_COLORS,
  TAILWIND_COLOR_ALIASES,
  THEME_COLORS,
} from '../src/design';
import { buildDesignTokensCss } from '../src/design/css';
import { getDioramaThemeColors } from '../src/stage/dioramaTheme';
import { cssCustomProperties, readRepoFile, stripComments } from './helpers/sourceText';

const generated = readRepoFile('src/design/tokens.generated.css');
const canvas = stripComments(readRepoFile('src/stage/DioramaCanvas.tsx'));
const light = getDioramaThemeColors();

/** Every tone the light branch resolves, in the shape `getDioramaThemeColors` returns. */
const TONES = [
  'bg',
  'fog',
  'dot',
  'gridCell',
  'gridSection',
  'borderLine',
  'axisLine',
  'ringColor',
  'floorColor',
  'selectionRing',
] as const;

describe('diorama palette bridge', () => {
  it('resolves every light-theme value from the palette', () => {
    expect(light.bg).toBe(DIORAMA_COLORS.bg);
    expect(light.dot).toBe(DIORAMA_COLORS.dot);
    expect(light.gridCell).toBe(DIORAMA_COLORS.gridCell);
    expect(light.gridSection).toBe(DIORAMA_COLORS.gridSection);
    expect(light.borderLine).toBe(DIORAMA_COLORS.borderLine);
    expect(light.axisLine).toBe(DIORAMA_COLORS.axisLine);
    expect(light.ringColor).toBe(DIORAMA_COLORS.ringColor);
    expect(light.floorColor).toBe(DIORAMA_COLORS.floorColor);
    expect(light.selectionRing).toBe(DIORAMA_COLORS.selectionRing);
    expect(light.floorOpacity).toBe(DIORAMA_OPACITIES.floor);
    expect(light.borderOpacity).toBe(DIORAMA_OPACITIES.border);
  });

  it('keeps the fog on the backdrop tone', () => {
    expect(light.fog).toBe(light.bg);
  });

  it('takes no tone the palette does not declare', () => {
    const declared = new Set<string>([
      ...Object.values(DIORAMA_COLORS),
      ...Object.values(SEMANTIC_COLORS),
    ]);
    const stray = TONES.map((key) => light[key]).filter((tone) => !declared.has(tone));
    expect(stray).toEqual([]);
  });

  it('shares the tones that already exist in the semantic set', () => {
    expect(DIORAMA_COLORS.borderLine).toBe(SEMANTIC_COLORS['--text-muted']);
    expect(DIORAMA_COLORS.ringColor).toBe(SEMANTIC_COLORS['--text-muted']);
    expect(DIORAMA_COLORS.axisLine).toBe(SEMANTIC_COLORS['--text-faint']);
    expect(DIORAMA_COLORS.floorColor).toBe(SEMANTIC_COLORS['--surface']);
    expect(DIORAMA_COLORS.selectionRing).toBe(SEMANTIC_COLORS['--source-match-active-border']);
  });

  it('derives the hover ring from the palette', () => {
    const start = canvas.indexOf('const HOVER_RING_COLOR');
    expect(start).toBeGreaterThan(-1);
    const block = canvas.slice(start, canvas.indexOf('};', start) + 2);
    expect(block).toContain("SEMANTIC_COLORS['--text-main']");
    expect(block).toContain("SEMANTIC_COLORS['--surface']");
    expect(block).not.toMatch(/#[0-9a-f]{3,8}/i);
  });
});

describe('emitted palette', () => {
  it('is what a fresh emit of src/design produces', () => {
    expect(buildDesignTokensCss()).toBe(generated);
  });

  it('carries the semantic colours exactly as the TS source declares them', () => {
    const rootBlock = cssCustomProperties(generated, /^:root,\s*\[data-theme-category="light"\]\s*\{/m);
    expect(Object.fromEntries(rootBlock)).toEqual({ ...SEMANTIC_COLORS });
  });

  it('carries the colour bridge exactly as the TS source declares it', () => {
    const themeBlock = cssCustomProperties(generated, /^@theme\s*\{/m);
    const aliases = Object.fromEntries(
      Object.entries(TAILWIND_COLOR_ALIASES).map(([alias, source]) => [alias, 'var(' + source + ')']),
    );
    expect(Object.fromEntries(themeBlock)).toEqual({ ...aliases, ...THEME_COLORS });
  });
});
