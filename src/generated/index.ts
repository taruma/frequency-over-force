import raw from './fofDataset.json';
import type { FofDataset } from '../core/dataset';

/**
 * Compiled by `npm run compile` from `data/source/*`. Do not edit by hand —
 * `tests/dataset-freshness.test.ts` fails if this file drifts from the sources.
 */
export const FOF_DATASET = raw as unknown as FofDataset;
