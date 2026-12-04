/**
 * Stage look selection for the 3D stage: the blueprint diorama (default) or the
 * procedurally textured lecture-hall set.
 *
 * Pure module: no React, DOM or three imports, so it is unit-testable in node.
 */

export type StageLook = 'blueprint' | 'textured';

/** Looks in the order the header toggle cycles through them. */
export const STAGE_LOOKS: readonly StageLook[] = ['blueprint', 'textured'];

export const DEFAULT_STAGE_LOOK: StageLook = 'blueprint';

export const STAGE_LOOK_LABELS: Readonly<Record<StageLook, string>> = {
  blueprint: 'Blueprint',
  textured: 'Textured',
};

/** Background and fog colour of the textured look (dark, warm lecture hall). */
export const TEXTURED_LOOK_BACKGROUND = '#15110e';
export const TEXTURED_LOOK_FOG_NEAR = 26;
export const TEXTURED_LOOK_FOG_FAR = 92;

export function isStageLook(value: unknown): value is StageLook {
  return value === 'blueprint' || value === 'textured';
}

/** Falls back to the blueprint look for anything unrecognised (e.g. stale storage). */
export function resolveStageLook(value: unknown): StageLook {
  return isStageLook(value) ? value : DEFAULT_STAGE_LOOK;
}

export function toggleStageLook(current: StageLook): StageLook {
  return current === 'blueprint' ? 'textured' : 'blueprint';
}

/**
 * Score props the textured look re-renders with film-matched materials.
 * Characters, floor spike marks and any other prop keep the blueprint renderer,
 * so blocking figures and their facing cues stay readable in both looks.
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
