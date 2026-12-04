import * as THREE from 'three';
import { PartBuilder, scaleGeometryUv, type PropPart } from './partBuilder';
import type { FigureMaterialKey } from './figureMaterials';

/** Repeats of the cloth tile per metre, so every garment shows the same weave. */
const WEAVE_PER_METRE = 5;

/**
 * Textured geometry for a score character, authored in the entity's local space
 * with the feet at y = 0 and the face toward +Z.
 *
 * The figure is a clothed, stylised person rather than a scan: the proportions
 * come from the entity's own height, width and depth, and the costume follows
 * the film's two characters (Mark in a navy shirt with rolled sleeves, grey
 * trousers and a moustache; Robert in a maroon sweater, navy trousers, grey hair
 * and beard, with glasses). Geometry is merged per surface, so a whole figure
 * costs one draw call per material.
 */
export function buildTexturedFigureParts(
  entityId: string,
  w: number,
  h: number,
  d: number,
): PropPart<FigureMaterialKey>[] {
  const parts = new PartBuilder<FigureMaterialKey>();
  const isRobert = entityId === 'robert';
  const s = h / 1.76;
  const halfW = w / 2;
  const halfD = d / 2;

  const ankleY = 0.075 * s;
  const hipY = 0.52 * h;
  const waistY = 0.565 * h;
  const shoulderY = 0.815 * h;
  const neckTopY = 0.88 * h;
  const headR = 0.104 * s;
  const headY = h - headR * 1.06;
  const eyeY = headY + 0.006 * s;

  const legX = 0.082 * s;
  const torsoTopHalfW = halfW - 0.088 * s;
  const torsoHalfD = halfD * 0.52;
  const torsoH = shoulderY - waistY;
  const armX = halfW - 0.05 * s;
  const frontZ = (y: number): number => torsoHalfD * (0.86 + 0.14 * ((y - waistY) / torsoH));
  const cloth = (geometry: THREE.BufferGeometry, around: number, along: number): void => {
    scaleGeometryUv(geometry, around * WEAVE_PER_METRE, along * WEAVE_PER_METRE);
  };

  // Shoes and trouser legs.
  for (const side of [-1, 1]) {
    const shoe = new THREE.SphereGeometry(1, 16, 10);
    shoe.scale(0.05 * s, 0.04 * s, 0.13 * s);
    shoe.translate(side * legX, 0.04 * s, 0.045 * s);
    parts.add('shoes', shoe);

    const legH = hipY - ankleY;
    const leg = new THREE.CylinderGeometry(0.09 * s, 0.064 * s, legH, 14);
    cloth(leg, 2 * Math.PI * 0.08 * s, legH);
    leg.translate(side * legX, ankleY + legH / 2, 0);
    parts.add('trousers', leg);
  }

  // Hips and torso.
  const pelvisH = waistY - hipY + 0.05 * h;
  const pelvis = new THREE.CylinderGeometry(1, 0.95, pelvisH, 20);
  pelvis.scale(torsoTopHalfW * 0.88, 1, torsoHalfD * 0.9);
  cloth(pelvis, 2 * Math.PI * torsoTopHalfW * 0.88, pelvisH);
  pelvis.translate(0, waistY - pelvisH / 2, 0);
  parts.add('trousers', pelvis);

  const torso = new THREE.CylinderGeometry(1, 0.86, torsoH, 24);
  torso.scale(torsoTopHalfW, 1, torsoHalfD);
  cloth(torso, 2 * Math.PI * torsoTopHalfW, torsoH);
  torso.translate(0, waistY + torsoH / 2, 0);
  parts.add('top', torso);

  const cap = new THREE.SphereGeometry(1, 20, 12);
  cap.scale(torsoTopHalfW * 1.04, 0.055 * s, torsoHalfD * 1.03);
  cloth(cap, 2 * Math.PI * torsoTopHalfW, Math.PI * 0.055 * s);
  cap.translate(0, shoulderY, 0);
  parts.add('top', cap);

  // Neck and head.
  const neckH = neckTopY - shoulderY + 0.03 * s;
  const neck = new THREE.CylinderGeometry(0.046 * s, 0.054 * s, neckH, 14);
  neck.translate(0, shoulderY + neckH / 2 - 0.01 * s, 0);
  parts.add('skin', neck);

  const head = new THREE.SphereGeometry(headR, 24, 18);
  head.scale(0.9, 1.08, 0.98);
  head.translate(0, headY, 0);
  parts.add('skin', head);

  const nose = new THREE.BoxGeometry(0.022 * s, 0.042 * s, 0.03 * s);
  nose.translate(0, headY - 0.012 * s, headR * 0.95);
  parts.add('skin', nose);

  // Hair: a cap tilted back so the forehead stays clear and the nape is covered.
  const hair = new THREE.SphereGeometry(headR * 1.09, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.54);
  hair.scale(0.9, 1.08, 0.98);
  hair.rotateX(-0.46);
  hair.translate(0, headY, 0);
  parts.add('hair', hair);

  for (const side of [-1, 1]) {
    const eye = new THREE.BoxGeometry(0.022 * s, 0.012 * s, 0.012 * s);
    eye.translate(side * 0.036 * s, eyeY, headR * 0.9);
    parts.add('hair', eye);
  }

  // Arms: sleeve to the elbow, then skin (rolled sleeves) or sleeve to the wrist.
  const shoulderJointY = shoulderY - 0.035 * s;
  const elbowY = 0.655 * h;
  const wristY = 0.505 * h;
  for (const side of [-1, 1]) {
    const upperSpan = shoulderJointY - elbowY;
    const upper = new THREE.CapsuleGeometry(0.046 * s, upperSpan - 0.092 * s, 6, 14);
    cloth(upper, 2 * Math.PI * 0.046 * s, upperSpan);
    upper.translate(side * armX, elbowY + upperSpan / 2, 0);
    parts.add('top', upper);

    const foreSpan = elbowY - wristY;
    const fore = new THREE.CapsuleGeometry(0.038 * s, foreSpan - 0.076 * s, 6, 14);
    if (isRobert) cloth(fore, 2 * Math.PI * 0.038 * s, foreSpan);
    fore.translate(side * armX, wristY + foreSpan / 2, 0);
    parts.add(isRobert ? 'top' : 'skin', fore);

    if (!isRobert) {
      const cuff = new THREE.CylinderGeometry(0.054 * s, 0.054 * s, 0.036 * s, 14);
      cloth(cuff, 2 * Math.PI * 0.054 * s, 0.036 * s);
      cuff.translate(side * armX, elbowY - 0.006 * s, 0);
      parts.add('top', cuff);
    }

    const hand = new THREE.SphereGeometry(1, 12, 10);
    hand.scale(0.03 * s, 0.062 * s, 0.044 * s);
    hand.translate(side * armX, wristY - 0.045 * s, 0.008 * s);
    parts.add('skin', hand);
  }

  if (isRobert) {
    // Beard, glasses and the sweater's crew neck.
    const beard = new THREE.SphereGeometry(
      headR * 1.06,
      24,
      10,
      0,
      Math.PI * 2,
      Math.PI * 0.58,
      Math.PI * 0.4,
    );
    beard.scale(0.92, 1.1, 1.0);
    beard.rotateX(-0.24);
    beard.translate(0, headY - 0.004 * s, 0.004 * s);
    parts.add('hair', beard);

    for (const side of [-1, 1]) {
      const rim = new THREE.TorusGeometry(0.027 * s, 0.0045 * s, 8, 20);
      rim.translate(side * 0.037 * s, eyeY, headR * 0.97);
      parts.add('metal', rim);

      const temple = new THREE.BoxGeometry(0.004 * s, 0.005 * s, 0.1 * s);
      temple.translate(side * 0.066 * s, eyeY + 0.002 * s, headR * 0.5);
      parts.add('metal', temple);
    }

    const bridge = new THREE.BoxGeometry(0.02 * s, 0.005 * s, 0.005 * s);
    bridge.translate(0, eyeY + 0.002 * s, headR * 0.98);
    parts.add('metal', bridge);

    const collar = new THREE.TorusGeometry(0.058 * s, 0.015 * s, 8, 18);
    collar.rotateX(Math.PI / 2);
    collar.translate(0, shoulderY + 0.012 * s, 0);
    parts.add('top', collar);
  } else {
    // Moustache, bracelet on the left wrist, belt and the shirt's buttons.
    const moustache = new THREE.BoxGeometry(0.06 * s, 0.016 * s, 0.02 * s);
    moustache.translate(0, headY - 0.046 * s, headR * 0.93);
    parts.add('hair', moustache);

    const bracelet = new THREE.TorusGeometry(0.041 * s, 0.005 * s, 8, 18);
    bracelet.rotateX(Math.PI / 2);
    bracelet.translate(armX, wristY + 0.02 * s, 0);
    parts.add('metal', bracelet);

    const belt = new THREE.CylinderGeometry(1, 1, 0.036 * s, 24);
    belt.scale(torsoTopHalfW * 0.89, 1, torsoHalfD * 0.9);
    belt.translate(0, waistY + 0.012 * s, 0);
    parts.add('belt', belt);

    for (let i = 0; i < 5; i += 1) {
      const y = waistY + torsoH * (0.2 + i * 0.15);
      const button = new THREE.SphereGeometry(0.009 * s, 8, 6);
      button.translate(0, y, frontZ(y) + 0.004 * s);
      parts.add('accent', button);
    }
  }

  // Soft contact shadow under the feet.
  const shade = new THREE.PlaneGeometry(w + 0.3, d + 0.3);
  shade.rotateX(-Math.PI / 2);
  shade.translate(0, 0.004, 0);
  parts.add('shadow', shade);

  return parts.build();
}
