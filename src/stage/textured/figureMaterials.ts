import * as THREE from 'three';
import type { TexturedStageTextures } from './proceduralTextures';

/** Every surface a textured figure is painted with. */
export type FigureMaterialKey =
  | 'skin'
  | 'hair'
  | 'top'
  | 'trousers'
  | 'shoes'
  | 'belt'
  | 'accent'
  | 'metal'
  | 'shadow';

export type FigureMaterialSet = Record<FigureMaterialKey, THREE.Material>;

/** Costume of one score character, learned from the film's two figures. */
export interface FigurePalette {
  skin: string;
  hair: string;
  top: string;
  trousers: string;
  shoes: string;
  belt: string;
  accent: string;
  metal: string;
}

export const FIGURE_PALETTES: Readonly<Record<string, FigurePalette>> = {
  // Mark: navy shirt with rolled sleeves, grey trousers, dark hair and moustache.
  mark: {
    skin: '#9a6648',
    hair: '#17120f',
    top: '#22335a',
    trousers: '#5b636d',
    shoes: '#17140f',
    belt: '#1b1511',
    accent: '#e9e5d9',
    metal: '#b98a3c',
  },
  // Robert: maroon sweater, navy trousers, grey hair and beard, glasses.
  robert: {
    skin: '#c68f72',
    hair: '#77797f',
    top: '#6a2230',
    trousers: '#1d2b44',
    shoes: '#4a2b18',
    belt: '#2a1c12',
    accent: '#e8e4da',
    metal: '#4a2e18',
  },
};

/** Costume used for a character the palette table does not name. */
export const DEFAULT_FIGURE_PALETTE: FigurePalette = FIGURE_PALETTES.mark;

export function resolveFigurePalette(entityId: string): FigurePalette {
  return FIGURE_PALETTES[entityId] ?? DEFAULT_FIGURE_PALETTE;
}

/** Surfaces that pick up the amber tint when a shot highlights the figure. */
export const HIGHLIGHTABLE_FIGURE_KEYS: readonly FigureMaterialKey[] = [
  'skin',
  'hair',
  'top',
  'trousers',
  'shoes',
  'belt',
];

/**
 * Builds one material per surface. Callers own the returned set and dispose it
 * when the figure look is switched off; the textures themselves are shared.
 */
export function createFigureMaterials(
  palette: FigurePalette,
  textures: TexturedStageTextures,
): FigureMaterialSet {
  return {
    skin: new THREE.MeshStandardMaterial({ color: palette.skin, roughness: 0.62, metalness: 0 }),
    hair: new THREE.MeshStandardMaterial({ color: palette.hair, roughness: 0.85, metalness: 0 }),
    top: new THREE.MeshStandardMaterial({
      color: palette.top,
      map: textures.weave,
      roughness: 0.88,
      metalness: 0,
    }),
    trousers: new THREE.MeshStandardMaterial({
      color: palette.trousers,
      map: textures.weave,
      roughness: 0.86,
      metalness: 0,
    }),
    shoes: new THREE.MeshStandardMaterial({ color: palette.shoes, roughness: 0.38, metalness: 0.05 }),
    belt: new THREE.MeshStandardMaterial({ color: palette.belt, roughness: 0.5, metalness: 0.05 }),
    accent: new THREE.MeshStandardMaterial({ color: palette.accent, roughness: 0.6, metalness: 0 }),
    metal: new THREE.MeshStandardMaterial({ color: palette.metal, roughness: 0.3, metalness: 0.85 }),
    shadow: new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.8,
    }),
  };
}

export function disposeFigureMaterials(materials: FigureMaterialSet): void {
  for (const key of Object.keys(materials) as FigureMaterialKey[]) {
    materials[key].dispose();
  }
}
