import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getDioramaThemeColors } from '../src/stage/dioramaTheme';
import { listFiles, readRepoFile, repoRoot, stripComments } from './helpers/sourceText';

const designFiles = listFiles(join(repoRoot, 'src', 'design'), ['.ts', '.tsx', '.css']);
const stageFiles = listFiles(join(repoRoot, 'src', 'stage'), ['.ts', '.tsx']);
/** The stage modules that resolve a theme; the rest of the stage owns events and input. */
const themingModules = ['src/stage/dioramaTheme.ts', 'src/stage/dioramaBackdrop.ts'];

const read = (file: string): string => readRepoFile(relative(repoRoot, file));
const label = (file: string): string => relative(repoRoot, file);

describe('theming reads no DOM', () => {
  it('never calls getComputedStyle in the design layer or the stage', () => {
    const offenders = [...designFiles, ...stageFiles].filter((file) =>
      /getComputedStyle/.test(stripComments(read(file))),
    );
    expect(offenders.map(label)).toEqual([]);
  });

  it('touches no document or window global in the design layer', () => {
    const offenders = designFiles.filter((file) =>
      /(?<![\w-])(?:document|window)(?![\w-])/.test(stripComments(read(file))),
    );
    expect(offenders.map(label)).toEqual([]);
  });

  it('touches no document or window global in the stage theming modules', () => {
    const offenders = themingModules.filter((file) =>
      /(?<![\w-])(?:document|window)(?![\w-])/.test(stripComments(readRepoFile(file))),
    );
    expect(offenders).toEqual([]);
  });

  it('keeps the theming modules free of React and three', () => {
    for (const file of themingModules) {
      expect(stripComments(readRepoFile(file))).not.toMatch(/from '(?:react|three|@react-three)/);
    }
  });

  it('resolves the light theme with no browser global in scope', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
    // The signature the call sites rely on: twelve fields, unchanged by the bridge.
    expect(Object.keys(getDioramaThemeColors()).sort()).toEqual(
      [
        'axisLine',
        'bg',
        'borderLine',
        'borderOpacity',
        'dot',
        'floorColor',
        'floorOpacity',
        'fog',
        'gridCell',
        'gridSection',
        'ringColor',
        'selectionRing',
      ].sort(),
    );
  });
});
