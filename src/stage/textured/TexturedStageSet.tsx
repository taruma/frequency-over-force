import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Group } from 'three';
import type { StageScore } from '../../core/stage/types';
import { PartBuilder, scaleGeometryUv, type PropPart } from './partBuilder';
import { getTexturedStageTextures, PANELS_PER_TILE } from './proceduralTextures';
import { createTexturedMaterials, disposeTexturedMaterials } from './texturedMaterials';
import {
  addStageNosing,
  STAGE_DECK_H,
  STAGE_NOSING_D,
  STAGE_SKIRT_H,
} from './texturedPropParts';

/**
 * Static lecture-hall architecture for the textured look.
 *
 * It is set dressing only. Nothing here is a score entity, so blocking, camera
 * math and entity picking are untouched; the back wall is derived from the
 * chalkboard entity so the score's own board sits flush against it, and the
 * stage wings line up with the riser entity's front edge and deck height.
 *
 * The hall is a dollhouse: walls, ceiling and floor are single-sided planes
 * that face inward, and every detail on the side and front walls is a plane as
 * well. A camera outside the room therefore looks straight through the near
 * surfaces, while a camera inside sees a closed room. Only the back wall, the
 * stage and the house furniture use solid boxes.
 *
 * The benches are deliberately backless. The score's stage camera sits low at
 * the back of the house, and a backrest in front of it walls off the stage.
 *
 * The suspended light is the one exception to "no boxes on the house side": it
 * is a real object, and it is only drawn for cameras underneath it so the
 * observer view from above stays clear.
 */

const ROOM_HALF_WIDTH = 5.6;
const ROOM_FRONT_Z = 7.6;
const CEILING_Y = 5.2;
const BACK_DADO_Y = 1.3;
const BACK_PANEL_TOP = 3.85;
const TALL_PANEL_TOP = 3.35;
const LOW_PANEL_TOP = 1.15;
const STAGE_ZONE_Z = 2.9;
const FIXTURE_Y = 4.2;
const FIXTURE_Z = -0.55;
const FIXTURE_W = 6.6;
const FIXTURE_D = 2.4;
const WINDOW_Y = 4.25;
const WINDOW_Z = 0.5;
const BENCH_ROWS: readonly number[] = [3.8, 4.7, 5.55, 6.55];
const BENCH_STEP: readonly number[] = [0, 0, 0.12, 0.24];
const BENCH_AISLE = 1.6;
const BENCH_LENGTH = 3.45;
const BENCH_SEAT_H = 0.44;
const BENCH_SEAT_T = 0.05;
const BENCH_SEAT_D = 0.42;
const STEP_1_Z = 5.05;
const STEP_2_Z = 6.05;
const STEP_1_H = 0.12;
const STEP_2_H = 0.24;
const DOOR_Z = 6.85;
const DOOR_W = 1.0;
const DOOR_H = 2.1;
const DOOR_SILL = STEP_2_H;

interface SetLayout {
  wallZ: number;
  stageTop: number;
  stageFront: number;
  riserHalf: number;
  boardHalf: number;
}

function readLayout(score: StageScore): SetLayout {
  const chalk = score.entities.find((entity) => entity.id === 'chalkboard');
  const riser = score.entities.find((entity) => entity.id === 'stage_riser');
  const boardDepth = chalk?.depth ?? 0.12;
  return {
    wallZ: (chalk ? chalk.position.z : -2.05) - boardDepth / 2 - 0.05,
    stageTop: riser ? riser.position.y + riser.height : 0.3,
    stageFront: riser ? riser.position.z + (riser.depth ?? 3.5) / 2 : 1.4,
    riserHalf: riser ? (riser.width ?? 9.2) / 2 : 4.6,
    boardHalf: chalk ? (chalk.width ?? 8.6) / 2 : 4.3,
  };
}

/**
 * Shaped end panel of a backless bench, authored in the bench's local space:
 * square at the back, with the front edge raked in towards the floor to leave
 * toe room. Grain runs up the panel.
 */
function createBenchEndGeometry(
  depth: number,
  height: number,
  thickness: number,
): THREE.BufferGeometry {
  const half = depth / 2;
  const toe = 0.075;
  const shape = new THREE.Shape();
  // The panel is drawn in the XY plane and turned a quarter turn, which maps
  // shape x to world -z: the +x side is the front of the bench, facing the stage.
  shape.moveTo(-half, 0);
  shape.lineTo(-half, height);
  shape.lineTo(half, height);
  shape.lineTo(half, height * 0.58);
  shape.lineTo(half - toe, 0);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  geometry.translate(0, 0, -thickness / 2);
  geometry.rotateY(Math.PI / 2);
  return geometry;
}

/**
 * One backless bench: a seat with a rounded front edge, aprons front and back,
 * shaped end panels, a centre support and a stretcher.
 */
function addBench(
  parts: PartBuilder,
  centreX: number,
  base: number,
  z: number,
  length: number,
): void {
  const seatTop = base + BENCH_SEAT_H;
  const under = seatTop - BENCH_SEAT_T;
  const seatMidY = seatTop - BENCH_SEAT_T / 2;

  parts.boxes('wood', (batch) => {
    batch.add({
      w: length,
      h: BENCH_SEAT_T,
      d: BENCH_SEAT_D,
      x: centreX,
      y: seatMidY,
      z,
      grain: 'x',
      uvPerMeter: 0.9,
    });
  });

  const nose = new THREE.CylinderGeometry(BENCH_SEAT_T / 2, BENCH_SEAT_T / 2, length, 12);
  scaleGeometryUv(nose, Math.PI * BENCH_SEAT_T * 0.9, length * 0.9);
  nose.rotateZ(Math.PI / 2);
  nose.translate(centreX, seatMidY, z - BENCH_SEAT_D / 2);
  parts.add('wood', nose);

  parts.boxes('woodDark', (batch) => {
    batch.add({
      w: length - 0.09,
      h: 0.1,
      d: 0.024,
      x: centreX,
      y: under - 0.05,
      z: z - BENCH_SEAT_D / 2 + 0.05,
      grain: 'x',
      uvPerMeter: 0.9,
    });
    batch.add({
      w: length - 0.09,
      h: 0.07,
      d: 0.024,
      x: centreX,
      y: under - 0.035,
      z: z + BENCH_SEAT_D / 2 - 0.05,
      grain: 'x',
      uvPerMeter: 0.9,
    });
    batch.add({
      w: 0.04,
      h: under - base,
      d: BENCH_SEAT_D - 0.12,
      x: centreX,
      y: base + (under - base) / 2,
      z,
      uvPerMeter: 0.9,
    });
    batch.add({
      w: length - 0.09,
      h: 0.05,
      d: 0.03,
      x: centreX,
      y: base + 0.15,
      z: z + 0.05,
      grain: 'x',
      uvPerMeter: 0.9,
    });
  });

  for (const end of [-1, 1]) {
    const panel = createBenchEndGeometry(BENCH_SEAT_D - 0.02, under - base, 0.045);
    panel.translate(centreX + end * (length / 2 - 0.0225), base, z);
    parts.add('wood', panel);
  }

  parts.boxes('shadow', (batch) => {
    batch.addPlane({
      w: length + 0.3,
      h: BENCH_SEAT_D + 0.3,
      x: centreX,
      y: base + 0.004,
      z,
      facing: 'py',
      uvFit: true,
    });
  });
}

function buildSetGeometry(layout: SetLayout): PropPart[] {
  const { wallZ, stageTop, stageFront, riserHalf, boardHalf } = layout;
  const parts = new PartBuilder();
  const roomW = ROOM_HALF_WIDTH * 2;
  const depth = ROOM_FRONT_Z - wallZ;
  const midZ = (ROOM_FRONT_Z + wallZ) / 2;
  const tallDepth = STAGE_ZONE_Z - wallZ;
  const tallMidZ = (STAGE_ZONE_Z + wallZ) / 2;
  const lowDepth = ROOM_FRONT_Z - STAGE_ZONE_Z;
  const lowMidZ = (ROOM_FRONT_Z + STAGE_ZONE_Z) / 2;
  const tile = PANELS_PER_TILE;

  // House floor.
  parts.boxes('parquet', (batch) => {
    batch.addPlane({ w: roomW, h: depth, y: 0, z: midZ, facing: 'py', uvPerMeter: 0.833 });
  });

  // Back wall: two rows of panels under the board, four rows beside and behind
  // it, then a cornice and plaster. Every band is laid out with a whole number
  // of panels, starting from the wall's centre line and from the dado.
  const backCols = 16;
  const backUpperH = BACK_PANEL_TOP - BACK_DADO_Y;
  parts.boxes('panel', (batch) => {
    batch.addPlane({
      w: roomW,
      h: BACK_DADO_Y,
      y: BACK_DADO_Y / 2,
      z: wallZ,
      facing: 'pz',
      uvScale: [backCols / (tile * roomW), 2 / (tile * BACK_DADO_Y)],
      uvOffset: [backCols / (2 * tile), 0],
    });
    batch.addPlane({
      w: roomW,
      h: backUpperH,
      y: BACK_DADO_Y + backUpperH / 2,
      z: wallZ,
      facing: 'pz',
      uvScale: [backCols / (tile * roomW), 4 / (tile * backUpperH)],
      uvOffset: [backCols / (2 * tile), (-BACK_DADO_Y * 4) / (tile * backUpperH)],
    });
  });
  parts.boxes('woodDark', (batch) => {
    batch.add({ w: roomW, h: 0.3, d: 0.04, y: 0.15, z: wallZ + 0.02, grain: 'x', uvPerMeter: 0.8 });
    batch.add({
      w: roomW,
      h: 0.07,
      d: 0.05,
      y: BACK_DADO_Y,
      z: wallZ + 0.025,
      grain: 'x',
      uvPerMeter: 0.8,
    });
    batch.add({
      w: roomW,
      h: 0.16,
      d: 0.12,
      y: BACK_PANEL_TOP + 0.08,
      z: wallZ + 0.06,
      grain: 'x',
      uvPerMeter: 0.8,
    });
    batch.add({
      w: roomW,
      h: 0.05,
      d: 0.18,
      y: BACK_PANEL_TOP + 0.185,
      z: wallZ + 0.09,
      grain: 'x',
      uvPerMeter: 0.8,
    });
  });
  parts.boxes('wood', (batch) => {
    for (const side of [-1, 1]) {
      batch.add({
        w: 0.36,
        h: BACK_PANEL_TOP,
        d: 0.1,
        x: side * (boardHalf + 0.2),
        y: BACK_PANEL_TOP / 2,
        z: wallZ + 0.05,
        uvPerMeter: 0.8,
      });
    }
  });
  const backPlasterBottom = BACK_PANEL_TOP + 0.21;
  parts.boxes('plaster', (batch) => {
    batch.addPlane({
      w: roomW,
      h: CEILING_Y - backPlasterBottom,
      y: (CEILING_Y + backPlasterBottom) / 2,
      z: wallZ,
      facing: 'pz',
      uvPerMeter: 0.5,
    });
  });

  // Side walls: tall panelling beside the stage, a low wainscot in the house,
  // plaster above, a cap rail on each and a pilaster where the two meet.
  const tallCols = 7;
  const lowCols = 7;
  for (const side of [-1, 1]) {
    const x = side * ROOM_HALF_WIDTH;
    const facing = side < 0 ? 'px' : 'nx';
    const inward = -side;
    parts.boxes('panel', (batch) => {
      batch.addPlane({
        w: tallDepth,
        h: TALL_PANEL_TOP,
        x,
        y: TALL_PANEL_TOP / 2,
        z: tallMidZ,
        facing,
        uvScale: [tallCols / (tile * tallDepth), 5 / (tile * TALL_PANEL_TOP)],
        uvOffset: [(-wallZ * tallCols) / (tile * tallDepth), 0],
      });
      batch.addPlane({
        w: lowDepth,
        h: LOW_PANEL_TOP,
        x,
        y: LOW_PANEL_TOP / 2,
        z: lowMidZ,
        facing,
        uvScale: [lowCols / (tile * lowDepth), 2 / (tile * LOW_PANEL_TOP)],
        uvOffset: [(-STAGE_ZONE_Z * lowCols) / (tile * lowDepth), 0],
      });
    });
    parts.boxes('plaster', (batch) => {
      batch.addPlane({
        w: tallDepth,
        h: CEILING_Y - TALL_PANEL_TOP,
        x,
        y: (CEILING_Y + TALL_PANEL_TOP) / 2,
        z: tallMidZ,
        facing,
        uvPerMeter: 0.5,
      });
      batch.addPlane({
        w: lowDepth,
        h: CEILING_Y - LOW_PANEL_TOP,
        x,
        y: (CEILING_Y + LOW_PANEL_TOP) / 2,
        z: lowMidZ,
        facing,
        uvPerMeter: 0.5,
      });
    });
    parts.boxes('woodDark', (batch) => {
      batch.addPlane({
        w: tallDepth,
        h: 0.09,
        x: x + inward * 0.03,
        y: TALL_PANEL_TOP,
        z: tallMidZ,
        facing,
        grain: 'z',
        uvPerMeter: 0.8,
      });
      batch.addPlane({
        w: 0.3,
        h: TALL_PANEL_TOP,
        x: x + inward * 0.04,
        y: TALL_PANEL_TOP / 2,
        z: STAGE_ZONE_Z,
        facing,
        uvPerMeter: 0.8,
      });
      // Cap rail of the house wainscot, broken where the door stands.
      const runs =
        side > 0
          ? [
              [STAGE_ZONE_Z, DOOR_Z - DOOR_W / 2 - 0.09],
              [DOOR_Z + DOOR_W / 2 + 0.09, ROOM_FRONT_Z],
            ]
          : [[STAGE_ZONE_Z, ROOM_FRONT_Z]];
      for (const [z0, z1] of runs) {
        batch.addPlane({
          w: z1 - z0,
          h: 0.07,
          x: x + inward * 0.03,
          y: LOW_PANEL_TOP,
          z: (z0 + z1) / 2,
          facing,
          grain: 'z',
          uvPerMeter: 0.8,
        });
      }
    });

    // Clerestory window: two leaded panes in a dark frame.
    const glassX = side * (ROOM_HALF_WIDTH - 0.012);
    const frameX = side * (ROOM_HALF_WIDTH - 0.024);
    parts.boxes('woodDark', (batch) => {
      batch.addPlane({
        w: 2.06,
        h: 0.1,
        x: frameX,
        y: WINDOW_Y + 0.43,
        z: WINDOW_Z,
        facing,
        grain: 'z',
        uvPerMeter: 0.8,
      });
      batch.addPlane({
        w: 2.06,
        h: 0.1,
        x: frameX,
        y: WINDOW_Y - 0.43,
        z: WINDOW_Z,
        facing,
        grain: 'z',
        uvPerMeter: 0.8,
      });
      for (const offset of [-0.98, 0, 0.98]) {
        batch.addPlane({
          w: 0.1,
          h: 0.96,
          x: frameX,
          y: WINDOW_Y,
          z: WINDOW_Z + offset,
          facing,
          uvPerMeter: 0.8,
        });
      }
    });
    parts.boxes('windowGlass', (batch) => {
      for (const offset of [-0.49, 0.49]) {
        batch.addPlane({
          w: 0.93,
          h: 0.76,
          x: glassX,
          y: WINDOW_Y,
          z: WINDOW_Z + offset,
          facing,
          uvFit: true,
        });
      }
    });

    // Panelled door at the back of the house, on the right-hand wall.
    if (side > 0) {
      const jamb = 0.09;
      parts.boxes('panel', (batch) => {
        batch.addPlane({
          w: DOOR_W,
          h: DOOR_H,
          x: x - 0.012,
          y: DOOR_SILL + DOOR_H / 2,
          z: DOOR_Z,
          facing,
          uvScale: [2 / (tile * DOOR_W), 4 / (tile * DOOR_H)],
          uvOffset: [
            (-(DOOR_Z - DOOR_W / 2) * 2) / (tile * DOOR_W),
            (-DOOR_SILL * 4) / (tile * DOOR_H),
          ],
        });
      });
      parts.boxes('woodDark', (batch) => {
        for (const end of [-1, 1]) {
          batch.addPlane({
            w: jamb,
            h: DOOR_H + jamb,
            x: x - 0.03,
            y: DOOR_SILL + (DOOR_H + jamb) / 2,
            z: DOOR_Z + end * (DOOR_W / 2 + jamb / 2),
            facing,
            uvPerMeter: 0.8,
          });
        }
        batch.addPlane({
          w: DOOR_W + jamb * 2,
          h: jamb,
          x: x - 0.03,
          y: DOOR_SILL + DOOR_H + jamb / 2,
          z: DOOR_Z,
          facing,
          grain: 'z',
          uvPerMeter: 0.8,
        });
      });
      const knob = new THREE.SphereGeometry(0.032, 16, 12);
      knob.translate(x - 0.06, DOOR_SILL + 1.0, DOOR_Z - DOOR_W / 2 + 0.1);
      parts.add('brass', knob);
    }
  }

  // Front wall of the house.
  const frontCols = 16;
  parts.boxes('panel', (batch) => {
    batch.addPlane({
      w: roomW,
      h: LOW_PANEL_TOP,
      y: LOW_PANEL_TOP / 2,
      z: ROOM_FRONT_Z,
      facing: 'nz',
      uvScale: [frontCols / (tile * roomW), 2 / (tile * LOW_PANEL_TOP)],
      uvOffset: [frontCols / (2 * tile), 0],
    });
  });
  parts.boxes('plaster', (batch) => {
    batch.addPlane({
      w: roomW,
      h: CEILING_Y - LOW_PANEL_TOP,
      y: (CEILING_Y + LOW_PANEL_TOP) / 2,
      z: ROOM_FRONT_Z,
      facing: 'nz',
      uvPerMeter: 0.5,
    });
  });
  parts.boxes('woodDark', (batch) => {
    batch.addPlane({
      w: roomW,
      h: 0.07,
      y: LOW_PANEL_TOP,
      z: ROOM_FRONT_Z - 0.03,
      facing: 'nz',
      grain: 'x',
      uvPerMeter: 0.8,
    });
  });

  // Ceiling.
  parts.boxes('ceiling', (batch) => {
    batch.addPlane({ w: roomW, h: depth, y: CEILING_Y, z: midZ, facing: 'ny', uvPerMeter: 0.5 });
  });

  // Left wall: two sconces and a clock, as on the stage side of the hall.
  const leftX = -ROOM_HALF_WIDTH;
  for (const z of [-1.35, 1.5]) {
    parts.boxes('brass', (batch) => {
      batch.add({ w: 0.02, h: 0.24, d: 0.12, x: leftX + 0.01, y: 2.86, z });
      batch.add({ w: 0.16, h: 0.02, d: 0.02, x: leftX + 0.1, y: 2.86, z });
    });
    const cup = new THREE.CylinderGeometry(0.032, 0.02, 0.035, 16);
    cup.translate(leftX + 0.18, 2.885, z);
    parts.add('brass', cup);
    const globe = new THREE.SphereGeometry(0.075, 20, 14);
    globe.translate(leftX + 0.18, 2.975, z);
    parts.add('sconceGlow', globe);
    const wash = new THREE.PlaneGeometry(1.1, 1.1);
    wash.rotateY(Math.PI / 2);
    wash.translate(leftX + 0.006, 3.0, z);
    parts.add('lampPool', wash);
  }
  const clockX = leftX + 0.03;
  const dial = new THREE.CircleGeometry(0.2, 48);
  dial.rotateY(Math.PI / 2);
  dial.translate(clockX, 2.7, 0.1);
  parts.add('clockFace', dial);
  const rim = new THREE.TorusGeometry(0.205, 0.014, 10, 48);
  rim.rotateY(Math.PI / 2);
  rim.translate(clockX, 2.7, 0.1);
  parts.add('brass', rim);

  // House: two raked steps with nosings, and two blocks of backless benches
  // either side of a centre aisle.
  parts.boxes('parquet', (batch) => {
    batch.add({
      w: roomW,
      h: STEP_1_H,
      d: STEP_2_Z - STEP_1_Z,
      y: STEP_1_H / 2,
      z: (STEP_1_Z + STEP_2_Z) / 2,
      uvPerMeter: 0.833,
    });
    batch.add({
      w: roomW,
      h: STEP_2_H,
      d: ROOM_FRONT_Z - STEP_2_Z,
      y: STEP_2_H / 2,
      z: (ROOM_FRONT_Z + STEP_2_Z) / 2,
      uvPerMeter: 0.833,
    });
  });
  parts.boxes('woodDark', (batch) => {
    batch.add({
      w: roomW,
      h: 0.034,
      d: 0.07,
      y: STEP_1_H - 0.013,
      z: STEP_1_Z + 0.025,
      grain: 'x',
      uvPerMeter: 0.8,
    });
    batch.add({
      w: roomW,
      h: 0.034,
      d: 0.07,
      y: STEP_2_H - 0.013,
      z: STEP_2_Z + 0.025,
      grain: 'x',
      uvPerMeter: 0.8,
    });
  });
  BENCH_ROWS.forEach((z, row) => {
    const base = BENCH_STEP[row];
    for (const side of [-1, 1]) {
      addBench(parts, side * (BENCH_AISLE + BENCH_LENGTH / 2), base, z, BENCH_LENGTH);
    }
  });

  // Stage wings: deck, fascia and nosing carry on from the riser entity to the
  // side walls, so the stage reads wall to wall as it does in the film.
  const wingW = ROOM_HALF_WIDTH - riserHalf;
  const wingDepth = stageFront - wallZ;
  const wingMidZ = (stageFront + wallZ) / 2;
  const wingBodyH = stageTop - STAGE_SKIRT_H - STAGE_DECK_H;
  const wingFieldH = wingBodyH - 0.06;
  for (const side of [-1, 1]) {
    const cx = side * (riserHalf + wingW / 2);
    parts.boxes('woodDark', (batch) => {
      batch.add({
        w: wingW,
        h: STAGE_SKIRT_H,
        d: wingDepth,
        x: cx,
        y: STAGE_SKIRT_H / 2,
        z: wingMidZ,
        uvPerMeter: 0.8,
      });
      batch.add({
        w: wingW,
        h: wingBodyH,
        d: wingDepth - 0.06,
        x: cx,
        y: STAGE_SKIRT_H + wingBodyH / 2,
        z: wingMidZ - 0.03,
        uvPerMeter: 0.8,
      });
    });
    parts.boxes('deck', (batch) => {
      batch.add({
        w: wingW,
        h: STAGE_DECK_H,
        d: wingDepth - STAGE_NOSING_D,
        x: cx,
        y: stageTop - STAGE_DECK_H / 2,
        z: wingMidZ - STAGE_NOSING_D / 2,
        uvPerMeter: 0.35,
      });
    });
    parts.boxes('wood', (batch) => {
      batch.add({
        w: wingW - 0.3,
        h: wingFieldH,
        d: 0.016,
        x: cx,
        y: STAGE_SKIRT_H + 0.03 + wingFieldH / 2,
        z: stageFront - 0.03 + 0.008,
        uvPerMeter: 0.8,
      });
    });
    addStageNosing(parts, wingW, cx, stageTop, stageFront);
  }

  return parts.build();
}

/**
 * The suspended light: a luminous panel recessed in a wooden tray, under a fine
 * egg-crate louvre, hung from the ceiling on four rods. It is seen from below.
 */
function buildFixtureGeometry(): PropPart[] {
  const parts = new PartBuilder();
  const frame = 0.16;
  const frameH = 0.14;
  const paneW = FIXTURE_W - frame * 2;
  const paneD = FIXTURE_D - frame * 2;
  const rows = 8;
  const cols = 26;
  const bar = 0.02;
  const paneY = FIXTURE_Y + 0.03;
  const barY = FIXTURE_Y + 0.014;
  const frameTop = FIXTURE_Y + frameH;

  parts.boxes('lightPane', (batch) => {
    batch.addPlane({ w: paneW, h: paneD, y: paneY, z: FIXTURE_Z, facing: 'ny', uvFit: true });
  });
  parts.boxes('black', (batch) => {
    for (let i = 1; i < rows; i += 1) {
      batch.addPlane({
        w: paneW,
        h: bar,
        y: barY,
        z: FIXTURE_Z - paneD / 2 + (paneD * i) / rows,
        facing: 'ny',
      });
    }
    for (let i = 1; i < cols; i += 1) {
      batch.addPlane({
        w: bar,
        h: paneD,
        x: -paneW / 2 + (paneW * i) / cols,
        y: barY - 0.001,
        z: FIXTURE_Z,
        facing: 'ny',
      });
    }
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        batch.add({
          w: 0.024,
          h: CEILING_Y - frameTop,
          d: 0.024,
          x: sx * (FIXTURE_W / 2 - 0.7),
          y: (CEILING_Y + frameTop) / 2,
          z: FIXTURE_Z + sz * (FIXTURE_D / 2 - frame / 2),
        });
      }
    }
  });
  parts.boxes('wood', (batch) => {
    const y = FIXTURE_Y + frameH / 2;
    batch.add({
      w: FIXTURE_W,
      h: frameH,
      d: frame,
      y,
      z: FIXTURE_Z - FIXTURE_D / 2 + frame / 2,
      grain: 'x',
      uvPerMeter: 0.8,
    });
    batch.add({
      w: FIXTURE_W,
      h: frameH,
      d: frame,
      y,
      z: FIXTURE_Z + FIXTURE_D / 2 - frame / 2,
      grain: 'x',
      uvPerMeter: 0.8,
    });
    batch.add({
      w: frame,
      h: frameH,
      d: FIXTURE_D - frame * 2,
      x: -FIXTURE_W / 2 + frame / 2,
      y,
      z: FIXTURE_Z,
      grain: 'z',
      uvPerMeter: 0.8,
    });
    batch.add({
      w: frame,
      h: frameH,
      d: FIXTURE_D - frame * 2,
      x: FIXTURE_W / 2 - frame / 2,
      y,
      z: FIXTURE_Z,
      grain: 'z',
      uvPerMeter: 0.8,
    });
  });

  return parts.build();
}

export interface TexturedStageSetProps {
  score: StageScore;
}

const TexturedStageSetComponent: React.FC<TexturedStageSetProps> = ({ score }) => {
  const layout = useMemo(() => readLayout(score), [score]);
  const materials = useMemo(() => createTexturedMaterials(getTexturedStageTextures()), []);
  const parts = useMemo(() => buildSetGeometry(layout), [layout]);
  const fixtureParts = useMemo(() => buildFixtureGeometry(), []);
  const fixtureRef = useRef<Group | null>(null);

  useEffect(() => {
    return () => {
      for (const part of parts) part.geometry.dispose();
    };
  }, [parts]);

  useEffect(() => {
    return () => {
      for (const part of fixtureParts) part.geometry.dispose();
    };
  }, [fixtureParts]);

  useEffect(() => {
    return () => disposeTexturedMaterials(materials);
  }, [materials]);

  // Imperative, allocation-free: the light is drawn only for cameras under it.
  useFrame((state) => {
    const fixture = fixtureRef.current;
    if (fixture) fixture.visible = state.camera.position.y < FIXTURE_Y;
  });

  return (
    <group>
      {parts.map((part, index) => (
        <mesh key={index} geometry={part.geometry} material={materials[part.material]} />
      ))}
      <group ref={fixtureRef}>
        {fixtureParts.map((part, index) => (
          <mesh key={index} geometry={part.geometry} material={materials[part.material]} />
        ))}
      </group>

      {/* Warm key from the light over the stage, cool fill from the house. */}
      <ambientLight intensity={0.42} color="#ffe8cc" />
      <hemisphereLight args={['#fff1dc', '#6b5340', 0.6]} />
      <directionalLight position={[1.5, 7.5, 5]} intensity={1.15} color="#ffe6c2" />
      <directionalLight position={[-4.5, 3.5, 6]} intensity={0.3} color="#9db4cc" />
      <pointLight
        position={[0, FIXTURE_Y - 0.4, FIXTURE_Z]}
        intensity={16}
        distance={20}
        decay={2}
        color="#fff0d4"
      />
    </group>
  );
};

export const TexturedStageSet = React.memo(TexturedStageSetComponent);
