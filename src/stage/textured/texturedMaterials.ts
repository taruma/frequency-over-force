import * as THREE from 'three';
import type { TexturedStageTextures } from './proceduralTextures';

/** Every surface the textured set can be painted with. */
export type TexturedMaterialKey =
  | 'wood'
  | 'woodDark'
  | 'oak'
  | 'panel'
  | 'parquet'
  | 'deck'
  | 'plaster'
  | 'ceiling'
  | 'slateA'
  | 'slateB'
  | 'slateC'
  | 'paperSheet'
  | 'paperEdge'
  | 'leather'
  | 'cloth'
  | 'brass'
  | 'steel'
  | 'greenGlass'
  | 'lampGlow'
  | 'lampPool'
  | 'chalk'
  | 'chalkYellow'
  | 'metronomeScale'
  | 'clockFace'
  | 'windowGlass'
  | 'sconceGlow'
  | 'lightPane'
  | 'black'
  | 'shadow';

export type TexturedMaterialSet = Record<TexturedMaterialKey, THREE.Material>;

/**
 * Materials that pick up the amber tint when their entity is highlighted by a
 * shot. Emissive and additive surfaces are left alone.
 */
export const HIGHLIGHTABLE_MATERIAL_KEYS: readonly TexturedMaterialKey[] = [
  'wood',
  'woodDark',
  'oak',
  'panel',
  'parquet',
  'deck',
  'plaster',
  'slateA',
  'slateB',
  'slateC',
  'paperSheet',
  'paperEdge',
  'leather',
  'cloth',
  'brass',
  'steel',
  'chalk',
  'chalkYellow',
  'metronomeScale',
  'black',
];

/** Emissive tint and strength applied to highlighted props. */
export const HIGHLIGHT_EMISSIVE = '#5a3a12';
export const HIGHLIGHT_EMISSIVE_INTENSITY = 0.55;

/**
 * Builds one material per surface. Callers own the returned set and dispose it
 * when the textured look is switched off; the textures themselves are shared.
 */
export function createTexturedMaterials(textures: TexturedStageTextures): TexturedMaterialSet {
  return {
    wood: new THREE.MeshStandardMaterial({
      map: textures.wood,
      bumpMap: textures.woodBump,
      bumpScale: 0.8,
      roughness: 0.46,
      metalness: 0,
    }),
    woodDark: new THREE.MeshStandardMaterial({
      map: textures.wood,
      bumpMap: textures.woodBump,
      bumpScale: 0.8,
      color: '#8f7a6c',
      roughness: 0.5,
      metalness: 0,
    }),
    // Pale oak for the stage nosing; it takes its relief from the walnut bump
    // map but has its own colour, so it reads as a different timber.
    oak: new THREE.MeshStandardMaterial({
      color: '#a88256',
      bumpMap: textures.woodBump,
      bumpScale: 0.5,
      roughness: 0.5,
      metalness: 0,
    }),
    panel: new THREE.MeshStandardMaterial({
      map: textures.panel,
      normalMap: textures.panelNormal,
      roughness: 0.5,
      metalness: 0,
    }),
    parquet: new THREE.MeshStandardMaterial({
      map: textures.parquet,
      roughness: 0.55,
      metalness: 0,
    }),
    deck: new THREE.MeshStandardMaterial({
      map: textures.deck,
      roughness: 0.2,
      metalness: 0.05,
      envMapIntensity: 0.3,
    }),
    plaster: new THREE.MeshStandardMaterial({
      map: textures.plaster,
      roughness: 0.95,
      metalness: 0,
    }),
    ceiling: new THREE.MeshStandardMaterial({
      map: textures.ceiling,
      roughness: 1,
      metalness: 0,
    }),
    slateA: new THREE.MeshStandardMaterial({ map: textures.slateA, roughness: 0.88, metalness: 0 }),
    slateB: new THREE.MeshStandardMaterial({ map: textures.slateB, roughness: 0.88, metalness: 0 }),
    slateC: new THREE.MeshStandardMaterial({ map: textures.slateC, roughness: 0.88, metalness: 0 }),
    paperSheet: new THREE.MeshStandardMaterial({
      map: textures.paperSheet,
      roughness: 0.9,
      metalness: 0,
    }),
    paperEdge: new THREE.MeshStandardMaterial({
      map: textures.paperEdge,
      roughness: 0.95,
      metalness: 0,
    }),
    leather: new THREE.MeshStandardMaterial({ color: '#4a2418', roughness: 0.6, metalness: 0 }),
    cloth: new THREE.MeshStandardMaterial({ color: '#1f2f3a', roughness: 0.85, metalness: 0 }),
    brass: new THREE.MeshStandardMaterial({ color: '#a8742a', roughness: 0.3, metalness: 0.86 }),
    steel: new THREE.MeshStandardMaterial({ color: '#b8c2cc', roughness: 0.25, metalness: 0.9 }),
    greenGlass: new THREE.MeshStandardMaterial({
      color: '#0f6b2c',
      roughness: 0.15,
      metalness: 0.05,
      emissive: '#0b3d1a',
      emissiveIntensity: 0.9,
      side: THREE.DoubleSide,
    }),
    lampGlow: new THREE.MeshBasicMaterial({ color: '#fff0c4' }),
    lampPool: new THREE.MeshBasicMaterial({
      map: textures.lightPool,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.6,
    }),
    chalk: new THREE.MeshStandardMaterial({ color: '#e8ebe6', roughness: 0.95, metalness: 0 }),
    chalkYellow: new THREE.MeshStandardMaterial({
      color: '#e6b84a',
      roughness: 0.95,
      metalness: 0,
    }),
    metronomeScale: new THREE.MeshStandardMaterial({
      map: textures.metronomeScale,
      roughness: 0.6,
      metalness: 0,
    }),
    clockFace: new THREE.MeshStandardMaterial({
      map: textures.clockFace,
      roughness: 0.5,
      metalness: 0,
    }),
    windowGlass: new THREE.MeshStandardMaterial({
      map: textures.windowGlass,
      emissiveMap: textures.windowGlass,
      emissive: '#ffffff',
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.1,
    }),
    sconceGlow: new THREE.MeshBasicMaterial({ color: '#ffe9c0' }),
    lightPane: new THREE.MeshBasicMaterial({ map: textures.lightPane }),
    black: new THREE.MeshStandardMaterial({ color: '#161616', roughness: 0.55, metalness: 0 }),
    shadow: new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    }),
  };
}

export function disposeTexturedMaterials(materials: TexturedMaterialSet): void {
  for (const key of Object.keys(materials) as TexturedMaterialKey[]) {
    materials[key].dispose();
  }
}
