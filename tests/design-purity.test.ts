import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  listFiles,
  readRepoFile,
  repoRoot,
  stripComments,
  stripCommentsAndStrings,
} from './helpers/sourceText';

const designRoot = join(repoRoot, 'src', 'design');
const files = listFiles(designRoot, ['.ts', '.tsx']);

const FORBIDDEN_MODULES = new Set(['react', 'react-dom', 'three', 'react/jsx-runtime']);
const FORBIDDEN_GLOBALS = [
  'window',
  'document',
  'performance',
  'navigator',
  'localStorage',
  'sessionStorage',
  'requestAnimationFrame',
  'setInterval',
  'setTimeout',
  'matchMedia',
  'getComputedStyle',
];

describe('src/design purity', () => {
  it('finds design files to check', () => {
    expect(files.length).toBeGreaterThanOrEqual(5);
  });

  it('imports nothing from react, react-dom or three', () => {
    const offenders: string[] = [];
    for (const file of files) {
      const name = relative(repoRoot, file);
      const src = stripComments(readRepoFile(name));
      const specs = [
        ...src.matchAll(/from\s+['"]([^'"]+)['"]/g),
        ...src.matchAll(/import\s+['"]([^'"]+)['"]/g),
      ].map((match) => match[1]);
      for (const spec of specs) {
        if (FORBIDDEN_MODULES.has(spec) || spec.startsWith('@react-three/')) {
          offenders.push(name + ' -> ' + spec);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('touches no browser globals', () => {
    const offenders: string[] = [];
    for (const file of files) {
      const name = relative(repoRoot, file);
      const code = stripCommentsAndStrings(readRepoFile(name));
      for (const global of FORBIDDEN_GLOBALS) {
        if (new RegExp('\\b' + global + '\\b').test(code)) offenders.push(name + ' -> ' + global);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('keeps the CSS renderer out of the app bundle', () => {
    // The barrel is what components import; the emitter script imports css.ts directly.
    expect(readRepoFile('src/design/index.ts')).not.toContain('./css');
  });
});
