import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ANIMATABLE_PROPERTIES, MOTION_KEYFRAMES } from '../src/design';
import { UI_TOKENS } from '../src/ui/tokens';
import {
  cssCustomProperties,
  listFiles,
  readRepoFile,
  repoRoot,
  stripComments,
} from './helpers/sourceText';

const generated = readRepoFile('src/design/tokens.generated.css');
const indexCss = readRepoFile('src/index.css');
const designDir = join('src', 'design');
const appFiles = listFiles(join(repoRoot, 'src'), ['.ts', '.tsx', '.css']).filter(
  (file) => !relative(repoRoot, file).startsWith(designDir),
);
const stageFiles = listFiles(join(repoRoot, 'src', 'stage'), ['.ts', '.tsx']);
const animatable = new Set<string>(ANIMATABLE_PROPERTIES);

const read = (file: string): string => readRepoFile(relative(repoRoot, file));
const label = (file: string): string => relative(repoRoot, file);

describe('motion policy', () => {
  it('transitions only the declared properties', () => {
    const offenders: string[] = [];
    let lists = 0;
    for (const file of appFiles) {
      for (const match of stripComments(read(file)).matchAll(/(?<![\w.-])transition-\[([^\]]+)\]/g)) {
        lists += 1;
        for (const property of match[1].split(',').map((part) => part.trim())) {
          if (!animatable.has(property)) offenders.push(label(file) + ' -> ' + property);
        }
      }
    }
    expect(offenders).toEqual([]);
    // The surface and press tokens are the two property lists; a scan finding none is broken.
    expect(lists).toBeGreaterThanOrEqual(2);
  });

  it('never animates a layout property or a filter', () => {
    const offenders: string[] = [];
    const sheets = [
      ['src/index.css', indexCss],
      ['src/design/tokens.generated.css', generated],
    ] as const;
    for (const [name, css] of sheets) {
      for (const match of css.matchAll(/transition-property\s*:\s*([^;]+);/g)) {
        for (const property of match[1].split(',').map((part) => part.trim())) {
          if (property !== 'none' && !animatable.has(property)) offenders.push(name + ' -> ' + property);
        }
      }
      // A shorthand would hide its property list.
      if (/^\s*transition\s*:/m.test(css)) offenders.push(name + ' -> transition shorthand');
      if (/transition[^;]*\bfilter\b/.test(css)) offenders.push(name + ' -> filter in a transition');
    }
    expect(offenders).toEqual([]);
  });

  it('never animates through an inline style', () => {
    const offenders: string[] = [];
    for (const file of appFiles.filter((candidate) => !candidate.endsWith('.css'))) {
      for (const match of stripComments(read(file)).matchAll(/style=\{\{([^}]*)\}\}/g)) {
        if (/\b(?:transition|animation)\b/.test(match[1])) offenders.push(label(file));
      }
    }
    expect(offenders).toEqual([]);
  });

  it('keeps the 3D stage free of CSS motion', () => {
    expect(stageFiles.length).toBeGreaterThan(10);
    const patterns = [
      /\btransition\b/,
      /\banimation\b/,
      /animate-/,
      /duration-\d/,
      /ease-(?:in|out|linear)/,
      /cubic-bezier/,
    ];
    const offenders: string[] = [];
    for (const file of stageFiles) {
      const text = stripComments(read(file));
      for (const pattern of patterns) {
        if (pattern.test(text)) offenders.push(label(file) + ' -> ' + String(pattern));
      }
    }
    expect(offenders).toEqual([]);
  });

  it('never transitions a window transform', () => {
    // The window rectangle is driven imperatively during a drag; a transform
    // transition would rubber-band it.
    const hudPanel = stripComments(readRepoFile('src/ui/HudPanel.tsx'));
    expect(hudPanel).not.toMatch(/\btransition\b/);
    expect(hudPanel).toContain('UI_TOKENS.motion.fadeSlow');
    expect(UI_TOKENS.motion.fadeSlow).toContain('transition-opacity');
    expect(UI_TOKENS.motion.fadeSlow).not.toContain('transform');

    for (const [name, token] of Object.entries(UI_TOKENS.motion)) {
      expect(token.includes('transform'), name).toBe(name === 'press' || name === 'thumb');
    }
  });

  it('uses only the keyframe allowlist', () => {
    const keyframes = [...generated.matchAll(/@keyframes\s+([\w-]+)/g)].map((match) => match[1]);
    expect(keyframes).toEqual(Object.keys(MOTION_KEYFRAMES));

    const used = new Set<string>();
    for (const file of appFiles) {
      for (const match of stripComments(read(file)).matchAll(/(?<![\w.-])obs-[a-z-]+-in\b/g)) {
        used.add(match[0]);
      }
    }
    expect([...used].sort()).toEqual(Object.keys(MOTION_KEYFRAMES).sort());
  });

  it('collapses every duration and entrance under reduced motion', () => {
    const reduced = cssCustomProperties(generated, /^\[data-motion="reduced"\]\s*\{/m);
    expect([...reduced.values()].every((value) => value === '0ms')).toBe(true);
    expect(generated).toContain('[data-motion="reduced"] *');
    expect(generated).toContain('transition-duration: 0ms !important;');
    expect(generated).toContain('animation: none !important;');
    expect(generated).toContain('scroll-behavior: auto !important;');
    // Nothing loops: a paused, idle HUD must leave no animation running.
    expect(generated).not.toContain('infinite');
  });

  it('keeps popovers on an enter-only animation', () => {
    expect(UI_TOKENS.layout.popover).toContain('obs-popover-in');
    expect(UI_TOKENS.layout.windowPopover).toContain('obs-popover-in');
    expect(UI_TOKENS.layout.popover).not.toMatch(/transition/);
    expect(UI_TOKENS.layout.windowPopover).not.toMatch(/transition/);
    for (const [name, token] of Object.entries(UI_TOKENS.motion)) {
      if (token.includes('obs-')) expect(name.startsWith('enter'), name).toBe(true);
    }
  });
});
