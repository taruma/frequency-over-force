import {
  DEFAULT_FIGURE_LOOK,
  DEFAULT_STAGE_LOOK,
  resolveFigureLook,
  resolveStageLook,
  type FigureLook,
  type StageLook,
} from '../stage/textured/stageLook';

const STORAGE_KEY = 'fof-stage-look-v1';
const FIGURE_STORAGE_KEY = 'fof-figure-look-v1';

/** Restores the saved stage look, falling back to the blueprint diorama. */
export function loadStageLook(): StageLook {
  try {
    return resolveStageLook(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULT_STAGE_LOOK;
  }
}

export function saveStageLook(look: StageLook): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, look);
  } catch {
    // Storage can be unavailable (private mode); the choice then lasts for the session.
  }
}

/** Restores the saved figure look, falling back to the blueprint mannequins. */
export function loadFigureLook(): FigureLook {
  try {
    return resolveFigureLook(window.localStorage.getItem(FIGURE_STORAGE_KEY));
  } catch {
    return DEFAULT_FIGURE_LOOK;
  }
}

export function saveFigureLook(look: FigureLook): void {
  try {
    window.localStorage.setItem(FIGURE_STORAGE_KEY, look);
  } catch {
    // Storage can be unavailable (private mode); the choice then lasts for the session.
  }
}
