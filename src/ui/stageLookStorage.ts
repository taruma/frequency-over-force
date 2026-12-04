import {
  DEFAULT_STAGE_LOOK,
  resolveStageLook,
  type StageLook,
} from '../stage/textured/stageLook';

const STORAGE_KEY = 'fof-stage-look-v1';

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
