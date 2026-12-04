import * as THREE from 'three';
import { blend2, createSeededRandom, createTileableNoise2D } from './seededRandom';

/**
 * Procedural surface textures for the textured stage look and its figures.
 *
 * Everything is painted once into 2D canvases from fixed seeds, so the set ships
 * no image files and looks identical on every load. The generators only run in a
 * browser (they need a canvas), and the results are cached for the session.
 */

export interface TexturedStageTextures {
  wood: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  panel: THREE.CanvasTexture;
  panelNormal: THREE.CanvasTexture;
  parquet: THREE.CanvasTexture;
  deck: THREE.CanvasTexture;
  plaster: THREE.CanvasTexture;
  ceiling: THREE.CanvasTexture;
  slateA: THREE.CanvasTexture;
  slateB: THREE.CanvasTexture;
  slateC: THREE.CanvasTexture;
  paperSheet: THREE.CanvasTexture;
  paperEdge: THREE.CanvasTexture;
  metronomeScale: THREE.CanvasTexture;
  clockFace: THREE.CanvasTexture;
  windowGlass: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  lightPool: THREE.CanvasTexture;
  lightPane: THREE.CanvasTexture;
  weave: THREE.CanvasTexture;
}

type Rgb = [number, number, number];

function makeCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Procedural textures need a 2D canvas context.');
  return { canvas, ctx };
}

/** Fills the canvas per pixel; `shade` writes an sRGB triple into `out`. */
function paint(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  shade: (u: number, v: number, out: Rgb) => void,
): void {
  const image = ctx.createImageData(width, height);
  const data = image.data;
  const out: Rgb = [0, 0, 0];
  for (let y = 0; y < height; y += 1) {
    const v = y / height;
    for (let x = 0; x < width; x += 1) {
      shade(x / width, v, out);
      const i = (y * width + x) * 4;
      data[i] = out[0];
      data[i + 1] = out[1];
      data[i + 2] = out[2];
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
}

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function mixInto(out: Rgb, a: Rgb, b: Rgb, t: number): void {
  out[0] = a[0] + (b[0] - a[0]) * t;
  out[1] = a[1] + (b[1] - a[1]) * t;
  out[2] = a[2] + (b[2] - a[2]) * t;
}

function ramp(out: Rgb, t: number, dark: Rgb, mid: Rgb, light: Rgb): void {
  if (t < 0.5) mixInto(out, dark, mid, t * 2);
  else mixInto(out, mid, light, (t - 0.5) * 2);
}

function toTexture(
  canvas: HTMLCanvasElement,
  repeat: boolean,
  srgb = true,
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  }
  texture.anisotropy = 4;
  return texture;
}

/* -------------------------------------------------------------------------- */
/* Wood                                                                        */
/* -------------------------------------------------------------------------- */

/** Dark walnut, kept close in value so the figure stays quiet under stage light. */
const WOOD_DARK: Rgb = [50, 30, 19];
const WOOD_MID: Rgb = [82, 50, 30];
const WOOD_LIGHT: Rgb = [110, 70, 43];

type WoodField = (u: number, v: number) => number;

/**
 * Walnut figure as one tileable value in [0, 1]: broad colour drift, fine
 * streaks, long fibres and a few growth rings. Grain runs along v. `density`
 * scales the grain frequency for textures that cover more than a square metre.
 */
function createWoodField(seed: number, density = 1): WoodField {
  const figure = createTileableNoise2D(seed, 2, 2);
  const streak = createTileableNoise2D(seed + 12, 72 * density, 3 * density);
  const fibre = createTileableNoise2D(seed + 26, 180 * density, 8 * density);
  return (u, v) => {
    const f = figure(u, v);
    const s = streak(u, v);
    const fb = fibre(u, v);
    const ring =
      0.5 + 0.5 * Math.sin((u * 9 * density + f * 0.8 + s * 0.2) * Math.PI * 2);
    return clamp01(
      0.5 + (s - 0.5) * 0.34 + (fb - 0.5) * 0.22 + (ring - 0.5) * 0.04 + (f - 0.5) * 0.22,
    );
  };
}

/** Satin walnut: colour map plus a matching bump map for the highlights. */
function createWoodTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const colour = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  const wood = createWoodField(11);
  const colourImage = colour.ctx.createImageData(size, size);
  const bumpImage = bump.ctx.createImageData(size, size);
  const out: Rgb = [0, 0, 0];

  for (let y = 0; y < size; y += 1) {
    const v = y / size;
    for (let x = 0; x < size; x += 1) {
      const t = wood(x / size, v);
      ramp(out, t, WOOD_DARK, WOOD_MID, WOOD_LIGHT);
      const i = (y * size + x) * 4;
      colourImage.data[i] = out[0];
      colourImage.data[i + 1] = out[1];
      colourImage.data[i + 2] = out[2];
      colourImage.data[i + 3] = 255;
      const height = Math.round(70 + t * 150);
      bumpImage.data[i] = height;
      bumpImage.data[i + 1] = height;
      bumpImage.data[i + 2] = height;
      bumpImage.data[i + 3] = 255;
    }
  }
  colour.ctx.putImageData(colourImage, 0, 0);
  bump.ctx.putImageData(bumpImage, 0, 0);

  return { map: toTexture(colour.canvas, true), bump: toTexture(bump.canvas, true, false) };
}

/** Wall panels per texture tile: one tile carries a 4 x 4 block of panels. */
export const PANELS_PER_TILE = 4;

/**
 * A block of wall panels per tile: each has a proud frame with a joint line, a
 * bevelled inner edge and a recessed field, and each takes its grain from a
 * different part of the wood field so a wall of them does not visibly repeat.
 * The relief lives in a normal map, so the walls can stay flat inward-facing
 * planes and still catch the key light.
 */
function createPanelTextures(): { map: THREE.CanvasTexture; normal: THREE.CanvasTexture } {
  const size = 1024;
  const cell = size / PANELS_PER_TILE;
  const colour = makeCanvas(size, size);
  const normal = makeCanvas(size, size);
  const wood = createWoodField(301, 2);
  const height = new Float32Array(size * size);
  const margin = 0.105;
  const bevel = 0.04;
  const joint = 0.008;
  const strength = 7;
  const colourImage = colour.ctx.createImageData(size, size);
  const normalImage = normal.ctx.createImageData(size, size);
  const out: Rgb = [0, 0, 0];

  for (let y = 0; y < size; y += 1) {
    const v = y / size;
    const cv = (y % cell) / cell;
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const cu = (x % cell) / cell;
      const d = Math.min(cu, 1 - cu, cv, 1 - cv);
      let h: number;
      if (d < joint) h = 0.82;
      else if (d < margin) h = 1;
      else if (d < margin + bevel) h = 1 - ((d - margin) / bevel) * 0.4;
      else h = 0.6;
      height[y * size + x] = h;

      const shade = 0.84 + 0.16 * h - (d >= margin - 0.02 && d < margin ? 0.1 : 0);
      ramp(out, wood(u, v), WOOD_DARK, WOOD_MID, WOOD_LIGHT);
      const i = (y * size + x) * 4;
      colourImage.data[i] = out[0] * shade;
      colourImage.data[i + 1] = out[1] * shade;
      colourImage.data[i + 2] = out[2] * shade;
      colourImage.data[i + 3] = 255;
    }
  }

  for (let y = 0; y < size; y += 1) {
    const up = ((y - 1 + size) % size) * size;
    const down = ((y + 1) % size) * size;
    for (let x = 0; x < size; x += 1) {
      const left = (x - 1 + size) % size;
      const right = (x + 1) % size;
      let nx = -(height[y * size + right] - height[y * size + left]) * strength;
      let ny = (height[down + x] - height[up + x]) * strength;
      let nz = 1;
      const length = Math.hypot(nx, ny, nz);
      nx /= length;
      ny /= length;
      nz /= length;
      const i = (y * size + x) * 4;
      normalImage.data[i] = (nx * 0.5 + 0.5) * 255;
      normalImage.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      normalImage.data[i + 2] = (nz * 0.5 + 0.5) * 255;
      normalImage.data[i + 3] = 255;
    }
  }

  colour.ctx.putImageData(colourImage, 0, 0);
  normal.ctx.putImageData(normalImage, 0, 0);
  return {
    map: toTexture(colour.canvas, true),
    normal: toTexture(normal.canvas, true, false),
  };
}

/* -------------------------------------------------------------------------- */
/* Floors and walls                                                            */
/* -------------------------------------------------------------------------- */

/** Staggered floorboards for the house, each board with its own tone. */
function createParquetTexture(): THREE.CanvasTexture {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size, size);
  const rows = 8;
  const rowH = size / rows;
  const plankLen = size / 2;
  const rand = createSeededRandom(53);
  const tones: number[][] = [];
  const offsets: number[] = [];
  for (let row = 0; row < rows; row += 1) {
    tones.push([0.84 + rand() * 0.3, 0.84 + rand() * 0.3]);
    offsets.push(Math.floor(rand() * plankLen));
  }
  const grain = createTileableNoise2D(57, 6, 96);
  const fine = createTileableNoise2D(61, 24, 200);

  paint(ctx, size, size, (u, v, out) => {
    const y = v * size;
    const row = Math.min(rows - 1, Math.floor(y / rowH));
    const xs = (u * size + offsets[row]) % size;
    const plank = Math.min(1, Math.floor(xs / plankLen));
    const edgeX = Math.min(xs % plankLen, plankLen - (xs % plankLen));
    const edgeY = Math.min(y % rowH, rowH - (y % rowH));
    const seam = edgeX < 1.1 || edgeY < 1.1 ? 0.55 : edgeX < 2.2 || edgeY < 2.2 ? 0.82 : 1;
    const t = clamp01(0.5 + (grain(u, v) - 0.5) * 0.5 + (fine(u, v) - 0.5) * 0.3);
    const base = (0.72 + t * 0.4) * tones[row][plank] * seam;
    out[0] = 112 * base;
    out[1] = 70 * base;
    out[2] = 38 * base;
  });

  return toTexture(canvas, true);
}

/** Polished near-black stage deck with faint clouding and scuffs. */
function createDeckTexture(): THREE.CanvasTexture {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size, size);
  const cloud = createTileableNoise2D(41, 4, 4);
  const speck = createTileableNoise2D(53, 96, 96);
  const vein = createTileableNoise2D(59, 5, 5);

  paint(ctx, size, size, (u, v, out) => {
    const t = blend2(cloud(u, v), speck(u, v), 0.3);
    const line = Math.max(0, 1 - Math.abs(vein(u, v) - 0.5) * 70);
    const base = 9 + t * 11 + line * 3;
    out[0] = base;
    out[1] = base + 2;
    out[2] = base + 3;
  });

  const rand = createSeededRandom(59);
  ctx.lineCap = 'round';
  for (let i = 0; i < 90; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const length = 8 + rand() * 46;
    const angle = rand() * Math.PI;
    ctx.strokeStyle = `rgba(190, 196, 204, ${(0.03 + rand() * 0.07).toFixed(3)})`;
    ctx.lineWidth = 0.6 + rand() * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
    ctx.stroke();
  }

  return toTexture(canvas, true);
}

/** Muted sage plaster for the walls above the panelling. */
function createPlasterTexture(): THREE.CanvasTexture {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const cloud = createTileableNoise2D(61, 5, 5);
  const grain = createTileableNoise2D(67, 64, 64);

  paint(ctx, size, size, (u, v, out) => {
    const t = blend2(cloud(u, v), grain(u, v), 0.45);
    out[0] = 118 + t * 16;
    out[1] = 122 + t * 16;
    out[2] = 100 + t * 14;
  });

  return toTexture(canvas, true);
}

/** Dark, matt ceiling. */
function createCeilingTexture(): THREE.CanvasTexture {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);
  const cloud = createTileableNoise2D(71, 4, 4);

  paint(ctx, size, size, (u, v, out) => {
    const t = cloud(u, v);
    out[0] = 58 + t * 10;
    out[1] = 54 + t * 9;
    out[2] = 48 + t * 8;
  });

  return toTexture(canvas, true);
}

/* -------------------------------------------------------------------------- */
/* Chalkboards                                                                 */
/* -------------------------------------------------------------------------- */

const CHALK_FONT = '"Cambria Math", "STIX Two Text", "Times New Roman", Georgia, serif';
const CHALK_WHITE = 'rgba(240, 244, 241, 0.94)';
const CHALK_YELLOW = 'rgba(236, 194, 84, 0.94)';

interface MathRun {
  text: string;
  kind: 'normal' | 'sub' | 'sup';
}

/** Splits `x_{i}^{2}` style markup into plain, subscript and superscript runs. */
function parseMath(markup: string): MathRun[] {
  const runs: MathRun[] = [];
  let buffer = '';
  let index = 0;
  while (index < markup.length) {
    const marker = markup[index];
    if ((marker === '_' || marker === '^') && markup[index + 1] === '{') {
      const end = markup.indexOf('}', index + 2);
      if (end > 0) {
        if (buffer) {
          runs.push({ text: buffer, kind: 'normal' });
          buffer = '';
        }
        runs.push({ text: markup.slice(index + 2, end), kind: marker === '_' ? 'sub' : 'sup' });
        index = end + 1;
        continue;
      }
    }
    buffer += marker;
    index += 1;
  }
  if (buffer) runs.push({ text: buffer, kind: 'normal' });
  return runs;
}

function setRunFont(ctx: CanvasRenderingContext2D, run: MathRun, size: number): void {
  ctx.font =
    run.kind === 'normal'
      ? `italic 500 ${size}px ${CHALK_FONT}`
      : `italic 400 ${size * 0.62}px ${CHALK_FONT}`;
}

function mathWidth(ctx: CanvasRenderingContext2D, markup: string, size: number): number {
  let width = 0;
  for (const run of parseMath(markup)) {
    setRunFont(ctx, run, size);
    width += ctx.measureText(run.text).width + (run.kind === 'normal' ? 0 : size * 0.04);
  }
  return width;
}

/** Draws one line of chalk maths; returns how far the pen travelled. */
function chalkMath(
  ctx: CanvasRenderingContext2D,
  markup: string,
  x: number,
  y: number,
  size: number,
  color: string = CHALK_WHITE,
): number {
  ctx.fillStyle = color;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  let cursor = x;
  for (const run of parseMath(markup)) {
    setRunFont(ctx, run, size);
    const dy = run.kind === 'sub' ? size * 0.22 : run.kind === 'sup' ? -size * 0.42 : 0;
    ctx.fillText(run.text, cursor, y + dy);
    cursor += ctx.measureText(run.text).width + (run.kind === 'normal' ? 0 : size * 0.04);
  }
  return cursor - x;
}

function chalkMathCentred(
  ctx: CanvasRenderingContext2D,
  markup: string,
  centreX: number,
  y: number,
  size: number,
  color: string = CHALK_WHITE,
): number {
  const width = mathWidth(ctx, markup, size);
  chalkMath(ctx, markup, centreX - width / 2, y, size, color);
  return width;
}

function chalkLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  width = 3,
  color: string = CHALK_WHITE,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.restore();
}

function chalkBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  width = 3,
): void {
  chalkLine(ctx, x, y, x + w, y, width);
  chalkLine(ctx, x + w, y, x + w, y + h, width);
  chalkLine(ctx, x + w, y + h, x, y + h, width);
  chalkLine(ctx, x, y + h, x, y, width);
}

function chalkCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  width = 3,
): void {
  ctx.save();
  ctx.strokeStyle = CHALK_WHITE;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/**
 * A chalk curve: `phaseAt` gives the phase in radians at each point of the
 * stroke, so two waves can be drawn converging on each other.
 */
function chalkWave(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  length: number,
  amplitude: number,
  cycles: number,
  phaseAt: (t: number) => number,
  width: number,
  color: string,
  dashed = false,
  decay = 0,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (dashed) ctx.setLineDash([14, 12]);
  ctx.beginPath();
  const steps = 180;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const envelope = decay > 0 ? Math.exp(-decay * t) : 1;
    const x = x0 + t * length;
    const y = y0 - Math.sin(t * cycles * Math.PI * 2 + phaseAt(t)) * amplitude * envelope;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

/** Left bay: the driven oscillator, with a phase-circle sketch. */
function drawBoardA(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  const x0 = 64;
  const size = 30;
  let y = 86;
  const heading = chalkMath(ctx, 'Driven oscillator', x0, y, 38);
  chalkLine(ctx, x0, y + 12, x0 + heading, y + 12, 3);
  y += 78;
  chalkMath(ctx, 'd^{2}x/dt^{2} + 2ζω_{0} dx/dt + ω_{0}^{2}x = F_{0} cos(ωt)', x0, y, size);
  y += 74;
  chalkMath(ctx, 'Ω = √(k/m)        T = 2π/Ω', x0, y, size);
  y += 74;
  chalkMath(ctx, 'Var(X) = E[(X − μ)^{2}]   →   spike under forcing', x0, y, size);
  y += 74;
  chalkMath(ctx, 'σ^{2} = ω^{2} + (Ω^{2}/2)', x0, y, size);
  y += 74;
  chalkMath(ctx, 'F_{ext} = −k·x − c·x′', x0, y, size);

  const cx = width - 200;
  const cy = 520;
  const r = 96;
  chalkLine(ctx, cx - r - 28, cy, cx + r + 28, cy, 2.5);
  chalkLine(ctx, cx, cy - r - 28, cx, cy + r + 28, 2.5);
  chalkCircle(ctx, cx, cy, r, 3);
  const angle = -0.7;
  chalkLine(
    ctx,
    cx,
    cy,
    cx + Math.cos(angle) * r,
    cy + Math.sin(angle) * r,
    3,
    CHALK_YELLOW,
  );
  chalkMath(ctx, 'θ', cx + 44, cy - 14, 28, CHALK_YELLOW);
  chalkMath(ctx, 'x', cx + r + 38, cy + 30, 26);

  chalkMath(ctx, 'phase lag:   tan(φ) = cω / (k − mω^{2})', x0, height - 56, 28, CHALK_YELLOW);
}

/** Centre bay: coupled oscillators locking in phase. */
function drawBoardB(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  const centre = width / 2;
  const heading = chalkMathCentred(ctx, 'Kuramoto coupled synchronization', centre, 92, 38);
  chalkLine(ctx, centre - heading / 2, 104, centre + heading / 2, 104, 3);

  const main = 'dθ_{i}/dt = ω_{i} + (K/N) Σ_{j} sin(θ_{j} − θ_{i})';
  const mainWidth = mathWidth(ctx, main, 36);
  chalkBox(ctx, centre - mainWidth / 2 - 28, 150, mainWidth + 56, 76, 3);
  chalkMath(ctx, main, centre - mainWidth / 2, 202, 36);

  chalkMathCentred(
    ctx,
    'r·e^{iψ} = (1/N) Σ_{j} e^{iθ_{j}}      [ order parameter r ∈ [0, 1] ]',
    centre,
    296,
    28,
  );
  chalkMathCentred(ctx, 'K_{c} = 2 / (π·g(0))    →    phase-locking threshold', centre, 370, 30);

  const plotX = 120;
  const plotW = width - 240;
  const axisY = 560;
  chalkLine(ctx, plotX, axisY, plotX + plotW, axisY, 2.5);
  chalkLine(ctx, plotX, axisY - 96, plotX, axisY + 96, 2.5);
  chalkWave(ctx, plotX, axisY, plotW, 70, 5, () => 0, 3.5, CHALK_WHITE);
  chalkWave(ctx, plotX, axisY, plotW, 70, 5, (t) => 1.7 * (1 - t), 3, CHALK_YELLOW, true);
  chalkMath(ctx, 't', plotX + plotW + 18, axisY + 30, 26);
  chalkMath(ctx, 'Δθ → 0', plotX + plotW - 150, axisY - 84, 26, CHALK_YELLOW);

  chalkMathCentred(ctx, 'weak coupling (wooden medium)   ⇒   Δθ → 0', centre, height - 56, 28);
}

/** Right bay: the shared floor, and the film's title line. */
function drawBoardC(ctx: CanvasRenderingContext2D, width: number): void {
  const x0 = 64;
  const centre = width / 2;
  chalkMath(ctx, 'M·x″_{board} + γ·x′_{board} = −Σ m_{i} l^{2} θ″_{i} cos θ_{i}', x0, 88, 28);
  chalkMath(ctx, 'E_{couple} = ½ I ω^{2} − mgl cos θ', x0, 170, 30);

  const heading = chalkMath(ctx, 'Shared floor impulse:', x0, 262, 32, CHALK_YELLOW);
  chalkLine(ctx, x0, 274, x0 + heading, 274, 3, CHALK_YELLOW);
  chalkMath(ctx, 'Δω = |ω_{1} − ω_{2}| < K_{eff}', x0, 344, 34);
  chalkMath(ctx, 'I·θ″ + c·θ′ + mgl sin θ = −m l·x″_{b}', x0, 426, 30);

  const title = chalkMathCentred(ctx, 'Frequency > Force', centre, 536, 46);
  chalkLine(ctx, centre - title / 2, 552, centre + title / 2, 552, 3.5);

  const plotX = 150;
  const plotW = width - 300;
  const axisY = 664;
  chalkLine(ctx, plotX, axisY, plotX + plotW, axisY, 2.5);
  chalkWave(ctx, plotX, axisY, plotW, 52, 5.5, () => 0, 3, CHALK_YELLOW, false, 2.4);
}

/**
 * A slate panel: cloudy blue-green slate, eraser smears and a layer of chalk
 * writing whose alpha is broken up per pixel so it reads as chalk dust.
 */
function createSlateTexture(
  seed: number,
  draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void,
): THREE.CanvasTexture {
  const width = 1024;
  const height = 768;
  const { canvas, ctx } = makeCanvas(width, height);

  const base = makeCanvas(256, 192);
  const cloud = createTileableNoise2D(seed, 4, 3);
  const grain = createTileableNoise2D(seed + 1, 64, 48);
  const dust = createTileableNoise2D(seed + 2, 5, 4);
  paint(base.ctx, 256, 192, (u, v, out) => {
    const t = blend2(cloud(u, v), grain(u, v), 0.3);
    const haze = Math.max(0, dust(u, v) - 0.5) * 2;
    out[0] = 24 + t * 16 + haze * 26;
    out[1] = 40 + t * 20 + haze * 30;
    out[2] = 42 + t * 22 + haze * 30;
  });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(base.canvas, 0, 0, width, height);

  const rand = createSeededRandom(seed + 3);
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i += 1) {
    const x = rand() * width;
    const y = rand() * height;
    ctx.strokeStyle = `rgba(170, 190, 186, ${(0.035 + rand() * 0.03).toFixed(3)})`;
    ctx.lineWidth = 50 + rand() * 60;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + (rand() - 0.5) * 300,
      y + (rand() - 0.5) * 120,
      x + (rand() - 0.5) * 460,
      y + (rand() - 0.5) * 200,
    );
    ctx.stroke();
  }

  const layer = makeCanvas(width, height);
  draw(layer.ctx, width, height);
  const image = layer.ctx.getImageData(0, 0, width, height);
  const data = image.data;
  const speckle = createTileableNoise2D(seed + 4, 256, 192);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      const alpha = data[i + 3];
      if (alpha === 0) continue;
      data[i + 3] = alpha * (0.58 + 0.42 * speckle(x / width, y / height));
    }
  }
  layer.ctx.putImageData(image, 0, 0);
  ctx.drawImage(layer.canvas, 0, 0);

  return toTexture(canvas, false);
}

/* -------------------------------------------------------------------------- */
/* Small props                                                                 */
/* -------------------------------------------------------------------------- */

/** A ruled note sheet with a small sketch; mapped once per sheet. */
function createPaperSheetTexture(): THREE.CanvasTexture {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const grain = createTileableNoise2D(83, 32, 32);

  paint(ctx, size, size, (u, v, out) => {
    const t = grain(u, v);
    out[0] = 228 + t * 14;
    out[1] = 218 + t * 14;
    out[2] = 192 + t * 16;
  });

  ctx.strokeStyle = 'rgba(96, 116, 150, 0.38)';
  ctx.lineWidth = 1;
  for (let y = 46; y < size - 12; y += 16) {
    ctx.beginPath();
    ctx.moveTo(8, y);
    ctx.lineTo(size - 8, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(170, 80, 70, 0.38)';
  ctx.beginPath();
  ctx.moveTo(34, 8);
  ctx.lineTo(34, size - 8);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(52, 54, 66, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let x = 46; x <= 150; x += 2) {
    const y = 26 - Math.sin(((x - 46) / 104) * Math.PI * 4) * 10;
    if (x === 46) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  const rand = createSeededRandom(89);
  ctx.strokeStyle = 'rgba(52, 54, 66, 0.6)';
  ctx.lineWidth = 1.2;
  for (let y = 46; y < size - 12; y += 16) {
    let x = 42 + rand() * 10;
    const end = size - 30 - rand() * 90;
    while (x < end) {
      const word = 8 + rand() * 26;
      ctx.beginPath();
      ctx.moveTo(x, y - 4);
      for (let i = 2; i <= word; i += 4) ctx.lineTo(x + i, y - 4 - rand() * 5);
      ctx.stroke();
      x += word + 6 + rand() * 8;
    }
  }

  return toTexture(canvas, false);
}

/** The edge of a stack of pages. */
function createPaperEdgeTexture(): THREE.CanvasTexture {
  const size = 64;
  const { canvas, ctx } = makeCanvas(size, size);

  paint(ctx, size, size, (_u, v, out) => {
    const line = Math.floor(v * size) % 3 === 0 ? 0.84 : 1;
    out[0] = 214 * line;
    out[1] = 200 * line;
    out[2] = 170 * line;
  });

  return toTexture(canvas, true);
}

/** Tempo scale plate for the metronome: ticks from slow to fast. */
function createMetronomeScaleTexture(): THREE.CanvasTexture {
  const width = 128;
  const height = 256;
  const { canvas, ctx } = makeCanvas(width, height);

  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, '#efe6c4');
  gradient.addColorStop(1, '#dccfa6');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = '#3a2416';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width / 2, 14);
  ctx.lineTo(width / 2, height - 14);
  ctx.stroke();

  const labels = ['208', '176', '144', '120', '104', '88', '72', '60'];
  ctx.fillStyle = '#3a2416';
  ctx.font = '600 13px Georgia, "Times New Roman", serif';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= 32; i += 1) {
    const y = 20 + (height - 40) * (i / 32);
    const major = i % 4 === 0;
    const half = major ? 24 : 12;
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(width / 2 - half, y);
    ctx.lineTo(width / 2 + half, y);
    ctx.stroke();
    if (major) {
      const label = labels[i / 4];
      if ((i / 4) % 2 === 0) {
        ctx.textAlign = 'left';
        ctx.fillText(label, width / 2 + 30, y);
      } else {
        ctx.textAlign = 'right';
        ctx.fillText(label, width / 2 - 30, y);
      }
    }
  }

  return toTexture(canvas, false);
}

/** Wall clock dial with Roman numerals, stopped at ten past ten. */
function createClockFaceTexture(): THREE.CanvasTexture {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const c = size / 2;

  const gradient = ctx.createRadialGradient(c, c, 10, c, c, c);
  gradient.addColorStop(0, '#f3ecd4');
  gradient.addColorStop(0.85, '#e4d9b8');
  gradient.addColorStop(1, '#c9bb93');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#2a1a10';
  ctx.lineCap = 'butt';
  for (let i = 0; i < 60; i += 1) {
    const angle = (i / 60) * Math.PI * 2;
    const inner = i % 5 === 0 ? 100 : 106;
    ctx.lineWidth = i % 5 === 0 ? 3 : 1.2;
    ctx.beginPath();
    ctx.moveTo(c + Math.sin(angle) * inner, c - Math.cos(angle) * inner);
    ctx.lineTo(c + Math.sin(angle) * 114, c - Math.cos(angle) * 114);
    ctx.stroke();
  }

  const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  ctx.fillStyle = '#2a1a10';
  ctx.font = '600 20px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  numerals.forEach((numeral, index) => {
    const angle = (index / 12) * Math.PI * 2;
    ctx.fillText(numeral, c + Math.sin(angle) * 80, c - Math.cos(angle) * 80);
  });

  const hand = (angle: number, length: number, width: number): void => {
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(c - Math.sin(angle) * 10, c + Math.cos(angle) * 10);
    ctx.lineTo(c + Math.sin(angle) * length, c - Math.cos(angle) * length);
    ctx.stroke();
  };
  hand(((10 + 10 / 60) / 12) * Math.PI * 2, 52, 6);
  hand((10 / 60) * Math.PI * 2, 82, 4);
  ctx.fillStyle = '#7a4a16';
  ctx.beginPath();
  ctx.arc(c, c, 7, 0, Math.PI * 2);
  ctx.fill();

  return toTexture(canvas, false);
}

/** Leaded window pane: dusk sky behind a rectangular lattice of thin cames. */
function createWindowGlassTexture(): THREE.CanvasTexture {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = createSeededRandom(79);
  const cols = 6;
  const rows = 4;
  const paneW = size / cols;
  const paneH = size / rows;

  // Each small pane takes its own slight tint, as hand-made glass does, over a
  // sky that fades from the top of the window to the bottom.
  for (let row = 0; row < rows; row += 1) {
    const t = row / (rows - 1);
    for (let col = 0; col < cols; col += 1) {
      const tone = 0.86 + rand() * 0.28;
      const r = Math.round((76 - t * 48) * tone);
      const g = Math.round((100 - t * 58) * tone);
      const b = Math.round((121 - t * 64) * tone);
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      ctx.fillRect(col * paneW, row * paneH, paneW, paneH);
    }
  }

  ctx.strokeStyle = 'rgba(13, 12, 11, 0.85)';
  ctx.lineWidth = 3;
  for (let col = 1; col < cols; col += 1) {
    ctx.beginPath();
    ctx.moveTo(col * paneW, 0);
    ctx.lineTo(col * paneW, size);
    ctx.stroke();
  }
  for (let row = 1; row < rows; row += 1) {
    ctx.beginPath();
    ctx.moveTo(0, row * paneH);
    ctx.lineTo(size, row * paneH);
    ctx.stroke();
  }
  ctx.lineWidth = 12;
  ctx.strokeRect(0, 0, size, size);

  return toTexture(canvas, false);
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
  gradient.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  return toTexture(canvas, false);
}

/** Warm pool of light, drawn additively on the surface a lamp sits on. */
function createLightPoolTexture(): THREE.CanvasTexture {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255, 214, 150, 0.6)');
  gradient.addColorStop(0.5, 'rgba(255, 200, 130, 0.22)');
  gradient.addColorStop(1, 'rgba(255, 190, 120, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  return toTexture(canvas, false);
}

/** Luminous panel of the suspended light: warm white, brightest at the centre. */
function createLightPaneTexture(): THREE.CanvasTexture {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);
  const centre = size / 2;
  const gradient = ctx.createRadialGradient(centre, centre, 4, centre, centre, size * 0.75);
  gradient.addColorStop(0, '#fffaf0');
  gradient.addColorStop(0.6, '#f6ead0');
  gradient.addColorStop(1, '#e2cfa6');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  return toTexture(canvas, false);
}

/* -------------------------------------------------------------------------- */
/* Cloth                                                                       */
/* -------------------------------------------------------------------------- */

/**
 * Neutral plain-weave cloth for the figures' clothing: warp and weft threads
 * with a little yarn irregularity, kept close to white so each garment takes
 * its colour from its material. Tiles seamlessly.
 */
function createWeaveTexture(): THREE.CanvasTexture {
  const size = 128;
  const threads = 32;
  const { canvas, ctx } = makeCanvas(size, size);
  const yarn = createTileableNoise2D(311, 16, 16);
  const slub = createTileableNoise2D(347, 4, 24);
  paint(ctx, size, size, (u, v, out) => {
    const warp = 0.5 + 0.5 * Math.cos(u * threads * Math.PI * 2);
    const weft = 0.5 + 0.5 * Math.cos(v * threads * Math.PI * 2);
    // Plain weave: the warp shows where it passes over the weft, and vice versa.
    const over = Math.sin(u * threads * Math.PI) * Math.sin(v * threads * Math.PI) > 0;
    const thread = over ? warp : weft;
    const value = Math.round(
      255 * clamp01(0.74 + thread * 0.16 + (yarn(u, v) - 0.5) * 0.1 + (slub(u, v) - 0.5) * 0.06),
    );
    out[0] = value;
    out[1] = value;
    out[2] = value;
  });
  return toTexture(canvas, true);
}

let cached: TexturedStageTextures | null = null;

/** Builds the texture set on first use and reuses it for the rest of the session. */
export function getTexturedStageTextures(): TexturedStageTextures {
  if (!cached) {
    const wood = createWoodTextures();
    const panel = createPanelTextures();
    cached = {
      wood: wood.map,
      woodBump: wood.bump,
      panel: panel.map,
      panelNormal: panel.normal,
      parquet: createParquetTexture(),
      deck: createDeckTexture(),
      plaster: createPlasterTexture(),
      ceiling: createCeilingTexture(),
      slateA: createSlateTexture(101, drawBoardA),
      slateB: createSlateTexture(131, drawBoardB),
      slateC: createSlateTexture(151, drawBoardC),
      paperSheet: createPaperSheetTexture(),
      paperEdge: createPaperEdgeTexture(),
      metronomeScale: createMetronomeScaleTexture(),
      clockFace: createClockFaceTexture(),
      windowGlass: createWindowGlassTexture(),
      contactShadow: createContactShadowTexture(),
      lightPool: createLightPoolTexture(),
      lightPane: createLightPaneTexture(),
      weave: createWeaveTexture(),
    };
  }
  return cached;
}

