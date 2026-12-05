import { describe, expect, it } from 'vitest';
import { buildDesignTokensCss } from '../src/design/css';
import { MOTION_DURATIONS, MOTION_EASINGS, MOTION_KEYFRAMES } from '../src/design/motion';
import { SEMANTIC_COLORS, TAILWIND_COLOR_ALIASES, THEME_COLORS } from '../src/design/palette';
import {
  CONTAINER_KEYS,
  ELEVATION,
  INSET_ELEVATION,
  RADII,
  SCRIPT_FONT_SIZE,
  SPACING_KEYS,
  SPACING_UNIT,
  TRACKING,
  TYPE_STEPS,
} from '../src/design/scales';
import { cssCustomProperties, readRepoFile } from './helpers/sourceText';

const generated = readRepoFile('src/design/tokens.generated.css');
const indexCss = readRepoFile('src/index.css');
const rootBlock = cssCustomProperties(generated, /^:root,\s*\[data-theme-category="light"\]\s*\{/m);
const themeBlock = cssCustomProperties(generated, /^@theme\s*\{/m);
const indexRootBlock = cssCustomProperties(indexCss, /^:root,\s*\[data-theme-category="light"\]\s*\{/m);
const indexThemeBlock = cssCustomProperties(indexCss, /^@theme\s*\{/m);

describe('generated design tokens', () => {
  it('matches a fresh emit of src/design', () => {
    expect(buildDesignTokensCss()).toBe(generated);
  });

  it('is imported by the app stylesheet', () => {
    expect(indexCss).toContain('@import "./design/tokens.generated.css";');
  });

  it('declares every scale step', () => {
    const expected = [
      ...Object.entries(TYPE_STEPS).map(([step, value]) => '--text-' + step + ': ' + value + ';'),
      ...Object.entries(RADII).map(([step, value]) => '--radius-' + step + ': ' + value + ';'),
      ...Object.entries(ELEVATION).map(([step, value]) => '--shadow-' + step + ': ' + value + ';'),
      ...Object.entries(INSET_ELEVATION).map(
        ([step, value]) => '--inset-shadow-' + step + ': ' + value + ';',
      ),
      ...Object.entries(TRACKING).map(([step, value]) => '--tracking-' + step + ': ' + value + ';'),
      ...Object.entries(SPACING_KEYS).map(([step, value]) => '--spacing-' + step + ': ' + value + ';'),
      ...Object.entries(CONTAINER_KEYS).map(
        ([step, value]) => '--container-' + step + ': ' + value + ';',
      ),
      ...Object.entries(MOTION_EASINGS).map(([step, value]) => '--ease-' + step + ': ' + value + ';'),
      '--spacing: ' + SPACING_UNIT + ';',
    ];
    const missing = expected.filter((declaration) => !generated.includes(declaration));
    expect(missing).toEqual([]);
  });

  it('spaces every calc() operator, so the browser accepts the value', () => {
    // `calc(100%-2rem)` is invalid CSS: the whole declaration is dropped and the element
    // falls back to content width. Every operator inside a calc() needs its spaces.
    const values = [...Object.values(CONTAINER_KEYS), ...Object.values(SPACING_KEYS)];
    const unspaced = values.filter((value) => /calc\([^)]*[^ ,(]-[^ ,)]/.test(value));
    expect(unspaced).toEqual([]);
  });

  it('emits one duration utility per motion step', () => {
    for (const step of Object.keys(MOTION_DURATIONS)) {
      const value = MOTION_DURATIONS[step as keyof typeof MOTION_DURATIONS];
      expect(generated).toContain('@utility motion-' + step + ' {');
      expect(generated).toContain('--motion-duration-' + step + ': ' + value + 'ms;');
    }
  });

  it('emits the keyframe allowlist and nothing else', () => {
    const keyframes = [...generated.matchAll(/@keyframes\s+([\w-]+)/g)].map((match) => match[1]);
    expect(keyframes).toEqual(Object.keys(MOTION_KEYFRAMES));
    const animated = [...generated.matchAll(/animation:\s*([\w-]+)\s+var\(/g)].map(
      (match) => match[1],
    );
    expect(animated).toEqual(Object.keys(MOTION_KEYFRAMES));
  });

  it('collapses every duration and entrance under reduced motion', () => {
    const reduced = cssCustomProperties(generated, /^\[data-motion="reduced"\]\s*\{/m);
    for (const step of Object.keys(MOTION_DURATIONS)) {
      expect(reduced.get('--motion-duration-' + step)).toBe('0ms');
    }
    expect(generated).toContain('transition-duration: 0ms !important;');
    expect(generated).toContain('animation: none !important;');
    expect(generated).toContain('scroll-behavior: auto !important;');
  });
});

describe('palette parity', () => {
  it('emits every semantic colour with the palette value', () => {
    const drifted: string[] = [];
    for (const [name, value] of Object.entries(SEMANTIC_COLORS)) {
      if (rootBlock.get(name) !== value) drifted.push(name + ': ' + String(rootBlock.get(name)));
    }
    expect(drifted).toEqual([]);
  });

  it('emits no colour the palette does not declare', () => {
    const extra = [...rootBlock.keys()].filter((name) => !(name in SEMANTIC_COLORS));
    expect(extra).toEqual([]);
  });

  it('bridges every colour utility to a semantic property', () => {
    const drifted: string[] = [];
    for (const [alias, source] of Object.entries(TAILWIND_COLOR_ALIASES)) {
      const expected = 'var(' + source + ')';
      if (themeBlock.get(alias) !== expected) drifted.push(alias + ': ' + String(themeBlock.get(alias)));
    }
    for (const [name, value] of Object.entries(THEME_COLORS)) {
      if (themeBlock.get(name) !== value) drifted.push(name + ': ' + String(themeBlock.get(name)));
    }
    expect(drifted).toEqual([]);
    const literals = [...themeBlock.entries()]
      .filter(([name, value]) => name.startsWith('--color-') && !value.startsWith('var('))
      .map(([name]) => name)
      .sort();
    expect(literals).toEqual(Object.keys(THEME_COLORS).sort());
  });

  it('keeps the script font size on the scale', () => {
    expect(indexRootBlock.get('--script-font-size')).toBe(SCRIPT_FONT_SIZE);
  });

  it('leaves index.css without a colour value of its own', () => {
    expect([...indexRootBlock.keys()]).toEqual(['--script-font-size']);
    const bridged = [...indexThemeBlock.keys()].filter((name) => name.startsWith('--color-'));
    expect(bridged).toEqual([]);
  });
});
