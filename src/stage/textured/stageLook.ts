/**
 * Look selection for the 3D stage: the procedurally textured lecture-hall set
 * (default) or the blueprint diorama, and the same choice for the figures,
 * which default to the blueprint mannequins.
 *
 * Pure module: no React, DOM or three imports, so it is unit-testable in node.
 */

export type StageLook = 'blueprint' | 'textured';

/** Looks in the order the header toggle cycles through them. */
export const STAGE_LOOKS: readonly StageLook[] = ['blueprint', 'textured'];

export const DEFAULT_STAGE_LOOK: StageLook = 'textured';

export const STAGE_LOOK_LABELS: Readonly<Record<StageLook, string>> = {
  blueprint: 'Blueprint',
  textured: 'Textured',
};

/**
 * Fog depth of the textured look. Its colour comes from the light diorama theme, so the hall
 * fades into the same tone as the dimmed dot-grid backdrop behind the transparent canvas.
 */
export const TEXTURED_LOOK_FOG_NEAR = 26;
export const TEXTURED_LOOK_FOG_FAR = 92;

export function isStageLook(value: unknown): value is StageLook {
  return value === 'blueprint' || value === 'textured';
}

/** Falls back to the default look for anything unrecognised (e.g. stale storage). */
export function resolveStageLook(value: unknown): StageLook {
  return isStageLook(value) ? value : DEFAULT_STAGE_LOOK;
}

export function toggleStageLook(current: StageLook): StageLook {
  return current === 'blueprint' ? 'textured' : 'blueprint';
}

/** How the characters are drawn: blueprint mannequins or textured figures. */
export type FigureLook = 'blueprint' | 'textured';

export const FIGURE_LOOKS: readonly FigureLook[] = ['blueprint', 'textured'];

export const DEFAULT_FIGURE_LOOK: FigureLook = 'blueprint';

export const FIGURE_LOOK_LABELS: Readonly<Record<FigureLook, string>> = {
  blueprint: 'Blueprint',
  textured: 'Textured',
};

export function isFigureLook(value: unknown): value is FigureLook {
  return value === 'blueprint' || value === 'textured';
}

/** Falls back to the blueprint mannequins for anything unrecognised. */
export function resolveFigureLook(value: unknown): FigureLook {
  return isFigureLook(value) ? value : DEFAULT_FIGURE_LOOK;
}

export function toggleFigureLook(current: FigureLook): FigureLook {
  return current === 'blueprint' ? 'textured' : 'blueprint';
}

/**
 * Score props the textured look re-renders with film-matched materials. Floor
 * spike marks and any other prop keep the blueprint renderer.
 */
export const TEXTURED_PROP_IDS: readonly string[] = [
  'stage_riser',
  'chalkboard',
  'desk',
  'papers',
  'lamp',
  'metronome',
];

export function isTexturedPropEntity(entityId: string): boolean {
  return TEXTURED_PROP_IDS.includes(entityId);
}

/** Score characters the figure look re-renders as textured figures. */
export const TEXTURED_FIGURE_IDS: readonly string[] = ['mark', 'robert'];

export function isTexturedFigureEntity(entityId: string): boolean {
  return TEXTURED_FIGURE_IDS.includes(entityId);
}
