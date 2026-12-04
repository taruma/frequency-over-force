/**
 * Deterministic random and tileable-noise helpers for the procedural textures.
 *
 * Pure module: no React, DOM or three imports, so it is unit-testable in node.
 * Every texture is generated from a fixed seed, so the set looks identical on
 * every load and no image assets are shipped.
 */

export type RandomSource = () => number;

/** mulberry32: small deterministic 32-bit PRNG returning values in [0, 1). */
export function createSeededRandom(seed: number): RandomSource {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Noise2D = (u: number, v: number) => number;

/**
 * Value noise on a `cellsU` x `cellsV` lattice that repeats exactly every unit of
 * u and v, so surfaces built from it tile seamlessly. Returns values in [0, 1].
 */
export function createTileableNoise2D(
  seed: number,
  cellsU: number,
  cellsV: number = cellsU,
): Noise2D {
  const rand = createSeededRandom(seed);
  const grid = new Float32Array(cellsU * cellsV);
  for (let i = 0; i < grid.length; i += 1) grid[i] = rand();

  return (u, v) => {
    const x = u * cellsU;
    const y = v * cellsV;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const ix0 = ((x0 % cellsU) + cellsU) % cellsU;
    const iy0 = ((y0 % cellsV) + cellsV) % cellsV;
    const ix1 = (ix0 + 1) % cellsU;
    const iy1 = (iy0 + 1) % cellsV;
    const a = grid[iy0 * cellsU + ix0];
    const b = grid[iy0 * cellsU + ix1];
    const c = grid[iy1 * cellsU + ix0];
    const d = grid[iy1 * cellsU + ix1];
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

/** Linear blend of two [0, 1] samples; `weight` is how much of `b` to take. */
export function blend2(a: number, b: number, weight: number): number {
  return a * (1 - weight) + b * weight;
}
