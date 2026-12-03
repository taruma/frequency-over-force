import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadDataset, repoRoot } from './helpers/loadSources';

const committed = JSON.parse(
  readFileSync(resolve(repoRoot, 'src/generated/fofDataset.json'), 'utf8'),
) as unknown;

describe('generated dataset freshness', () => {
  it('matches a fresh compile of data/source', () => {
    expect(committed).toEqual(JSON.parse(JSON.stringify(loadDataset())));
  });
});
