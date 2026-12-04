import * as THREE from 'three';
import { PartBuilder, scaleGeometryUv, type PropPart } from './partBuilder';
import { createSeededRandom } from './seededRandom';
import type { TexturedMaterialKey } from './texturedMaterials';

/** Shared section of the stage front, so the riser and the set's wings line up. */
export const STAGE_SKIRT_H = 0.05;
export const STAGE_DECK_H = 0.04;
export const STAGE_NOSING_R = 0.03;
export const STAGE_NOSING_D = 0.1;

/**
 * Pale oak nosing along a run of stage front: a flat strip let into the deck
 * and a rounded bead over the edge, the way the film's stage is finished.
 */
export function addStageNosing(
  parts: PartBuilder,
  width: number,
  centreX: number,
  top: number,
  frontZ: number,
): void {
  parts.boxes('oak', (batch) => {
    batch.add({
      w: width,
      h: STAGE_DECK_H,
      d: STAGE_NOSING_D,
      x: centreX,
      y: top - STAGE_DECK_H / 2,
      z: frontZ - STAGE_NOSING_D / 2,
      grain: 'x',
      uvPerMeter: 0.8,
    });
  });
  const bead = new THREE.CylinderGeometry(STAGE_NOSING_R, STAGE_NOSING_R, width, 16);
  scaleGeometryUv(bead, Math.PI * STAGE_NOSING_R * 0.8, width * 0.8);
  bead.rotateZ(Math.PI / 2);
  bead.translate(centreX, top - STAGE_NOSING_R, frontZ);
  parts.add('oak', bead);
}

/** Soft contact shadow under a prop, drawn just above the surface it stands on. */
function addContactShadow(parts: PartBuilder, w: number, d: number, spread = 0.5): void {
  const shade = new THREE.PlaneGeometry(w + spread, d + spread);
  shade.rotateX(-Math.PI / 2);
  shade.translate(0, 0.004, 0);
  parts.add('shadow', shade);
}

/**
 * Stage riser: polished deck over a panelled wooden fascia, a skirting that
 * stands proud of the panels and a pale oak nosing along the front edge.
 */
function buildStageRiser(w: number, h: number, d: number): PropPart[] {
  const parts = new PartBuilder();
  const skirtH = STAGE_SKIRT_H;
  const deckH = STAGE_DECK_H;
  const bodyH = h - skirtH - deckH;
  const bodyHalfW = (w - 0.06) / 2;
  const bodyHalfD = (d - 0.06) / 2;

  parts.boxes('woodDark', (batch) => {
    batch.add({ w, h: skirtH, d, y: skirtH / 2, uvPerMeter: 0.8 });
    batch.add({ w: w - 0.06, h: bodyH, d: d - 0.06, y: skirtH + bodyH / 2, uvPerMeter: 0.8 });
  });
  parts.boxes('deck', (batch) => {
    batch.add({
      w,
      h: deckH,
      d: d - STAGE_NOSING_D,
      y: h - deckH / 2,
      z: -STAGE_NOSING_D / 2,
      uvPerMeter: 0.35,
    });
  });

  const fieldH = bodyH - 0.06;
  const fieldY = skirtH + 0.03 + fieldH / 2;
  const frontFields = 9;
  const frontPitch = (w - 0.3) / frontFields;
  const endFields = 3;
  const endPitch = (d - 0.3) / endFields;

  parts.boxes('wood', (batch) => {
    for (let i = 0; i < frontFields; i += 1) {
      batch.add({
        w: frontPitch - 0.09,
        h: fieldH,
        d: 0.016,
        x: (i - (frontFields - 1) / 2) * frontPitch,
        y: fieldY,
        z: bodyHalfD + 0.008,
        uvPerMeter: 0.8,
      });
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < endFields; i += 1) {
        batch.add({
          w: 0.016,
          h: fieldH,
          d: endPitch - 0.09,
          x: side * (bodyHalfW + 0.008),
          y: fieldY,
          z: (i - (endFields - 1) / 2) * endPitch,
          uvPerMeter: 0.8,
        });
      }
    }
  });

  addStageNosing(parts, w, 0, h, d / 2);

  return parts.build();
}

/**
 * Three-bay chalkboard: heavy frame, pilasters between the bays, a chalk tray
 * with chalk and an eraser, and one slate panel per bay.
 */
function buildChalkboard(w: number, h: number, d: number): PropPart[] {
  const parts = new PartBuilder();
  const frame = 0.1;
  const pilaster = 0.16;
  const back = 0.03;
  const slateZ = d / 2 - 0.035;
  const bayW = (w - frame * 2 - pilaster * 2) / 3;
  const bayH = h - frame * 2;
  const dividerX = bayW / 2 + pilaster / 2;

  parts.boxes('woodDark', (batch) => {
    batch.add({
      w: w - 0.04,
      h: h - 0.04,
      d: back,
      y: h / 2,
      z: -d / 2 + back / 2,
      uvPerMeter: 0.8,
    });
  });

  parts.boxes('wood', (batch) => {
    batch.add({ w, h: frame, d, y: h - frame / 2, grain: 'x', uvPerMeter: 0.8 });
    batch.add({ w, h: frame, d, y: frame / 2, grain: 'x', uvPerMeter: 0.8 });
    batch.add({ w: frame, h, d, x: -w / 2 + frame / 2, uvPerMeter: 0.8 });
    batch.add({ w: frame, h, d, x: w / 2 - frame / 2, uvPerMeter: 0.8 });
    for (const x of [-dividerX, dividerX]) {
      batch.add({
        w: pilaster,
        h: h - frame * 2 + 0.02,
        d: d + 0.03,
        x,
        y: h / 2,
        z: 0.015,
        uvPerMeter: 0.8,
      });
    }
    batch.add({
      w: w - 0.5,
      h: 0.03,
      d: 0.1,
      y: 0.045,
      z: d / 2 + 0.05,
      grain: 'x',
      uvPerMeter: 0.8,
    });
    batch.add({
      w: w - 0.5,
      h: 0.022,
      d: 0.014,
      y: 0.071,
      z: d / 2 + 0.093,
      grain: 'x',
      uvPerMeter: 0.8,
    });
  });

  const slateKeys: readonly TexturedMaterialKey[] = ['slateA', 'slateB', 'slateC'];
  [-bayW - pilaster, 0, bayW + pilaster].forEach((centreX, index) => {
    const slate = new THREE.PlaneGeometry(bayW + 0.02, bayH + 0.02);
    slate.translate(centreX, h / 2, slateZ);
    parts.add(slateKeys[index], slate);
  });

  const trayTop = 0.06;
  const trayZ = d / 2 + 0.05;
  parts.boxes('chalk', (batch) => {
    batch.add({ w: 0.07, h: 0.012, d: 0.012, x: -0.82, y: trayTop + 0.006, z: trayZ });
    batch.add({ w: 0.06, h: 0.012, d: 0.012, x: -0.69, y: trayTop + 0.006, z: trayZ + 0.012 });
    batch.add({ w: 0.065, h: 0.012, d: 0.012, x: 1.9, y: trayTop + 0.006, z: trayZ - 0.008 });
  });
  parts.boxes('chalkYellow', (batch) => {
    batch.add({ w: 0.065, h: 0.012, d: 0.012, x: 1.12, y: trayTop + 0.006, z: trayZ + 0.01 });
  });
  parts.boxes('black', (batch) => {
    batch.add({ w: 0.14, h: 0.022, d: 0.05, x: 0.42, y: trayTop + 0.011, z: trayZ });
  });
  parts.boxes('woodDark', (batch) => {
    batch.add({ w: 0.14, h: 0.012, d: 0.05, x: 0.42, y: trayTop + 0.028, z: trayZ });
  });

  return parts.build();
}

/**
 * Lecture desk: plinth, body with a framed and fielded front and ends, cornice,
 * overhanging top, and three drawers a side with brass pulls on the speaker's
 * side.
 */
function buildDesk(w: number, h: number, d: number): PropPart[] {
  const parts = new PartBuilder();
  const plinthH = 0.08;
  const topH = 0.045;
  const corniceH = 0.03;
  const bodyW = w - 0.1;
  const bodyD = d - 0.1;
  const bodyY0 = plinthH;
  const bodyY1 = h - topH - corniceH;
  const bodyH = bodyY1 - bodyY0;
  const bodyMidY = bodyY0 + bodyH / 2;
  const frontZ = bodyD / 2;
  const sideX = bodyW / 2;
  const relief = 0.012;
  const stile = 0.09;
  const bay = (bodyW - stile * 4) / 3;
  const railBottom = 0.12;
  const railTop = 0.1;
  const fieldH = bodyH - railBottom - railTop - 0.06;
  const fieldY = bodyY0 + railBottom + 0.03 + fieldH / 2;

  parts.boxes('woodDark', (batch) => {
    batch.add({ w, h: plinthH, d, y: plinthH / 2, grain: 'x', uvPerMeter: 0.9 });
    batch.add({
      w: w - 0.03,
      h: corniceH,
      d: d - 0.03,
      y: bodyY1 + corniceH / 2,
      grain: 'x',
      uvPerMeter: 0.9,
    });
  });

  parts.boxes('wood', (batch) => {
    batch.add({ w: bodyW, h: bodyH, d: bodyD, y: bodyMidY, grain: 'x', uvPerMeter: 0.9 });
    batch.add({
      w: w + 0.06,
      h: topH,
      d: d + 0.08,
      y: h - topH / 2,
      grain: 'x',
      uvPerMeter: 0.9,
    });

    // Audience side: rails, stiles and one raised field per bay.
    batch.add({
      w: bodyW,
      h: railBottom,
      d: relief,
      y: bodyY0 + railBottom / 2,
      z: frontZ + relief / 2,
      grain: 'x',
      uvPerMeter: 0.9,
    });
    batch.add({
      w: bodyW,
      h: railTop,
      d: relief,
      y: bodyY1 - railTop / 2,
      z: frontZ + relief / 2,
      grain: 'x',
      uvPerMeter: 0.9,
    });
    for (let i = 0; i < 4; i += 1) {
      batch.add({
        w: stile,
        h: bodyH,
        d: relief,
        x: -sideX + stile / 2 + i * (bay + stile),
        y: bodyMidY,
        z: frontZ + relief / 2,
        uvPerMeter: 0.9,
      });
    }
    for (let i = 0; i < 3; i += 1) {
      batch.add({
        w: bay - 0.06,
        h: fieldH,
        d: 0.02,
        x: (i - 1) * (bay + stile),
        y: fieldY,
        z: frontZ + 0.01,
        uvPerMeter: 0.9,
      });
    }

    // Ends: the same frame and field, turned through ninety degrees.
    for (const side of [-1, 1]) {
      const x = side * (sideX + relief / 2);
      batch.add({
        w: relief,
        h: railBottom,
        d: bodyD,
        x,
        y: bodyY0 + railBottom / 2,
        grain: 'z',
        uvPerMeter: 0.9,
      });
      batch.add({
        w: relief,
        h: railTop,
        d: bodyD,
        x,
        y: bodyY1 - railTop / 2,
        grain: 'z',
        uvPerMeter: 0.9,
      });
      for (const z of [-bodyD / 2 + stile / 2, bodyD / 2 - stile / 2]) {
        batch.add({ w: relief, h: bodyH, d: stile, x, y: bodyMidY, z, uvPerMeter: 0.9 });
      }
      batch.add({
        w: 0.02,
        h: fieldH,
        d: bodyD - stile * 2 - 0.06,
        x: side * (sideX + 0.01),
        y: fieldY,
        uvPerMeter: 0.9,
      });
    }
  });

  // Speaker's side: two columns of three drawers with brass pulls.
  const drawerW = (bodyW - 0.3) / 2 - 0.04;
  const drawerH = 0.16;
  const drawerD = 0.016;
  const backZ = -bodyD / 2;
  const drawerXs = [-(drawerW / 2 + 0.05), drawerW / 2 + 0.05];
  const drawerY = (row: number): number => bodyY0 + 0.16 + row * 0.215;

  parts.boxes('wood', (batch) => {
    for (const x of drawerXs) {
      for (let row = 0; row < 3; row += 1) {
        batch.add({
          w: drawerW,
          h: drawerH,
          d: drawerD,
          x,
          y: drawerY(row),
          z: backZ - drawerD / 2,
          grain: 'x',
          uvPerMeter: 0.9,
        });
      }
    }
  });
  parts.boxes('brass', (batch) => {
    for (const x of drawerXs) {
      for (let row = 0; row < 3; row += 1) {
        batch.add({ w: 0.12, h: 0.014, d: 0.014, x, y: drawerY(row), z: backZ - drawerD - 0.007 });
      }
    }
  });

  addContactShadow(parts, w, d);

  return parts.build();
}

/** A loose stack of note sheets beside two books. */
function buildPapers(w: number, h: number, d: number): PropPart[] {
  const parts = new PartBuilder();
  const rand = createSeededRandom(97);
  const sheetW = 0.29;
  const sheetD = 0.21;
  const sheetH = 0.004;
  const sheets = 9;
  const stackX = -w * 0.2;

  for (let i = 0; i < sheets; i += 1) {
    const top = i === sheets - 1;
    const sheet = parts.boxes(top ? 'paperSheet' : 'paperEdge', (batch) => {
      batch.add({ w: sheetW, h: sheetH, d: sheetD, uvFit: top, uvPerMeter: 20 });
    });
    sheet.rotateY((rand() - 0.5) * 0.12);
    sheet.translate(
      stackX + (top ? 0 : (rand() - 0.5) * 0.02),
      sheetH / 2 + i * (sheetH + 0.0012),
      (rand() - 0.5) * 0.016,
    );
  }

  const bookX = w * 0.26;
  const bookW = 0.2;
  const bookD = Math.min(d * 0.8, 0.28);
  const bookH = Math.min(h * 0.3, 0.04);
  const bookTurn = 0.12;
  const cover = parts.boxes('leather', (batch) => {
    batch.add({ w: bookW, h: bookH, d: bookD, y: bookH / 2, uvPerMeter: 3 });
  });
  cover.rotateY(bookTurn);
  cover.translate(bookX, 0, 0.01);
  const pages = parts.boxes('paperEdge', (batch) => {
    batch.add({
      w: bookW - 0.012,
      h: bookH - 0.01,
      d: bookD - 0.008,
      x: 0.008,
      y: bookH / 2,
      uvPerMeter: 20,
    });
  });
  pages.rotateY(bookTurn);
  pages.translate(bookX, 0, 0.01);

  const upperH = Math.min(h * 0.2, 0.026);
  const upperTurn = -0.09;
  const upper = parts.boxes('cloth', (batch) => {
    batch.add({
      w: bookW * 0.9,
      h: upperH,
      d: bookD * 0.88,
      y: bookH + upperH / 2,
      uvPerMeter: 3,
    });
  });
  upper.rotateY(upperTurn);
  upper.translate(bookX - 0.004, 0, 0.004);
  const label = parts.boxes('brass', (batch) => {
    batch.add({
      w: bookW * 0.36,
      h: 0.002,
      d: bookD * 0.16,
      x: 0.02,
      y: bookH + upperH + 0.001,
      z: -0.02,
    });
  });
  label.rotateY(upperTurn);
  label.translate(bookX - 0.004, 0, 0.004);

  return parts.build();
}

/**
 * Banker's lamp: stepped brass base and stem, a yoke carrying a green glass
 * hood with brass bands, a bulb, a pull chain and a warm pool on the desk.
 */
function buildLamp(w: number, h: number, d: number): PropPart[] {
  const parts = new PartBuilder();
  const r = Math.min(w, d) / 2;
  const stemH = h * 0.6;
  const yokeY = 0.058 + stemH;
  const hoodR = r * 0.5;
  const hoodLen = w * 0.88;
  const hoodY = yokeY + 0.018;

  const baseA = new THREE.CylinderGeometry(r * 0.62, r * 0.7, 0.014, 36);
  baseA.translate(0, 0.007, 0);
  parts.add('brass', baseA);
  const baseB = new THREE.CylinderGeometry(r * 0.4, r * 0.54, 0.014, 36);
  baseB.translate(0, 0.021, 0);
  parts.add('brass', baseB);
  const collar = new THREE.CylinderGeometry(r * 0.09, r * 0.15, 0.03, 18);
  collar.translate(0, 0.043, 0);
  parts.add('brass', collar);
  const stem = new THREE.CylinderGeometry(r * 0.05, r * 0.065, stemH, 16);
  stem.translate(0, 0.058 + stemH / 2, 0);
  parts.add('brass', stem);

  parts.boxes('brass', (batch) => {
    batch.add({ w: hoodLen + 0.024, h: 0.01, d: 0.012, y: yokeY });
    for (const side of [-1, 1]) {
      batch.add({ w: 0.008, h: 0.05, d: 0.012, x: side * (hoodLen / 2 + 0.008), y: yokeY + 0.02 });
    }
  });

  const hood = new THREE.CylinderGeometry(hoodR, hoodR, hoodLen, 28, 1, true, 0, Math.PI);
  hood.rotateZ(Math.PI / 2);
  hood.translate(0, hoodY, 0);
  parts.add('greenGlass', hood);
  for (const side of [-1, 1]) {
    const cap = new THREE.CircleGeometry(hoodR, 20, 0, Math.PI);
    cap.rotateY((side * Math.PI) / 2);
    cap.translate((side * hoodLen) / 2, hoodY, 0);
    parts.add('greenGlass', cap);

    const band = new THREE.CylinderGeometry(hoodR + 0.004, hoodR + 0.004, 0.01, 28, 1, true, 0, Math.PI);
    band.rotateZ(Math.PI / 2);
    band.translate(side * (hoodLen / 2 - 0.005), hoodY, 0);
    parts.add('brass', band);
  }

  const bulb = new THREE.SphereGeometry(0.02, 18, 12);
  bulb.translate(0, hoodY + 0.006, 0);
  parts.add('lampGlow', bulb);

  const chain = new THREE.CylinderGeometry(0.0022, 0.0022, 0.07, 6);
  chain.translate(hoodLen * 0.3, yokeY - 0.04, 0);
  parts.add('brass', chain);
  const bead = new THREE.SphereGeometry(0.006, 10, 8);
  bead.translate(hoodLen * 0.3, yokeY - 0.078, 0);
  parts.add('brass', bead);

  const pool = new THREE.PlaneGeometry(0.56, 0.56);
  pool.rotateX(-Math.PI / 2);
  pool.translate(0, 0.004, 0);
  parts.add('lampPool', pool);

  return parts.build();
}

/**
 * Mechanical metronome: tapered walnut body on a small plinth and feet, a tempo
 * scale on the front face, a steel pendulum with a brass weight, and a winding
 * key on the side.
 */
function buildMetronome(w: number, h: number, d: number): PropPart[] {
  const parts = new PartBuilder();
  const half = Math.min(w, d) / 2;
  const footH = 0.008;
  const plinthH = 0.02;
  const capH = 0.008;
  const bodyBottom = footH + plinthH;
  const bodyH = h - bodyBottom - capH;
  const topHalf = half * 0.18;
  const slope = Math.atan2(half - topHalf, bodyH);
  const faceZ = (y: number): number => half - (y - bodyBottom) * Math.tan(slope);

  parts.boxes('black', (batch) => {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        batch.add({
          w: 0.01,
          h: footH,
          d: 0.01,
          x: sx * half * 0.42,
          y: footH / 2,
          z: sz * half * 0.42,
        });
      }
    }
  });
  parts.boxes('woodDark', (batch) => {
    batch.add({ w: half * 1.08, h: plinthH, d: half * 1.08, y: footH + plinthH / 2, uvPerMeter: 2 });
    batch.add({
      w: topHalf * 2 + 0.012,
      h: capH,
      d: topHalf * 2 + 0.012,
      y: h - capH / 2,
      uvPerMeter: 2,
    });
  });

  const raw = new THREE.CylinderGeometry(topHalf * Math.SQRT2, half * Math.SQRT2, bodyH, 4, 1);
  raw.rotateY(Math.PI / 4);
  const body = raw.toNonIndexed();
  body.computeVertexNormals();
  body.translate(0, bodyBottom + bodyH / 2, 0);
  parts.add('wood', body);

  const plateH = bodyH * 0.7;
  const plateW = Math.min(half * 0.62, 0.034);
  const plateY = bodyBottom + bodyH * 0.52;
  const plate = new THREE.PlaneGeometry(plateW, plateH);
  plate.rotateX(-slope);
  plate.translate(0, plateY + Math.sin(slope) * 0.002, faceZ(plateY) + Math.cos(slope) * 0.002);
  parts.add('metronomeScale', plate);

  const rodY = bodyBottom + bodyH * 0.56;
  const rod = new THREE.BoxGeometry(0.005, bodyH * 0.8, 0.003);
  rod.rotateX(-slope);
  rod.translate(0, rodY + Math.sin(slope) * 0.006, faceZ(rodY) + Math.cos(slope) * 0.006);
  parts.add('steel', rod);

  const weightY = bodyBottom + bodyH * 0.72;
  const weight = new THREE.BoxGeometry(0.02, 0.024, 0.008);
  weight.rotateX(-slope);
  weight.translate(
    0,
    weightY + Math.sin(slope) * 0.011,
    faceZ(weightY) + Math.cos(slope) * 0.011,
  );
  parts.add('brass', weight);

  const pivotY = bodyBottom + bodyH * 0.16;
  const pivot = new THREE.BoxGeometry(0.014, 0.012, 0.008);
  pivot.rotateX(-slope);
  pivot.translate(0, pivotY + Math.sin(slope) * 0.006, faceZ(pivotY) + Math.cos(slope) * 0.006);
  parts.add('brass', pivot);

  const keyY = bodyBottom + bodyH * 0.12;
  const key = new THREE.CylinderGeometry(0.004, 0.004, 0.016, 12);
  key.rotateZ(Math.PI / 2);
  key.translate(half - (keyY - bodyBottom) * Math.tan(slope) + 0.008, keyY, 0);
  parts.add('brass', key);

  addContactShadow(parts, half * 2, half * 2, 0.12);

  return parts.build();
}

/**
 * Textured geometry for a score prop, authored in the entity's local space with
 * its base at y = 0. Returns null for anything the textured look leaves to the
 * blueprint renderer.
 */
export function buildTexturedPropParts(
  entityId: string,
  w: number,
  h: number,
  d: number,
): PropPart[] | null {
  switch (entityId) {
    case 'stage_riser':
      return buildStageRiser(w, h, d);
    case 'chalkboard':
      return buildChalkboard(w, h, d);
    case 'desk':
      return buildDesk(w, h, d);
    case 'papers':
      return buildPapers(w, h, d);
    case 'lamp':
      return buildLamp(w, h, d);
    case 'metronome':
      return buildMetronome(w, h, d);
    default:
      return null;
  }
}
