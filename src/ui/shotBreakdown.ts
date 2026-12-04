/**
 * Pure view model for the shot pill on the diorama: the active coverage shot's
 * identity and the camera details the StageFlow score carries for it.
 *
 * Adapted from stageflow/stageplay `src/ui/shotBreakdownUtils.ts` and
 * `src/core/storyboardLayout.ts` (read-only reference). No React, DOM or Three.js
 * imports, so every label here is unit-testable.
 */
import type { SceneEntityDef, StageFrame, StageScore, TargetAnchor, Vec3 } from '../core/stage';
import { matchEntityTargetKey } from '../core/stage/cameraTargetResolver';
import { formatApertureFStop } from '../core/stage/opticsMath';
import { splitShotLabel } from './shotLabel';

export interface ResolvedTargetInfo {
  label: string;
  /** The targeted entity's score colour, when the target names one. */
  color?: string;
  isEntity: boolean;
}

export interface ShotBreakdown {
  /** `#02`, or `#--` while no shot is active. */
  shotTag: string;
  /** Framing type lifted from the label, e.g. `OTS`. */
  framing: string;
  /** Who and what the shot covers, e.g. `Mark — Spikes`. */
  subject: string;
  /** The whole label, or the score title while no shot is active. */
  label: string;
  /** `85mm`. */
  lensLabel: string;
  /** `f/2.8`, or null while the lens is stopped down to deep focus. */
  apertureLabel: string | null;
  /** `tripod`, `track`, `spline track` — null when the shot declares no mount. */
  rigLabel: string | null;
  /** `cut`, `dolly`… exactly as the score spells the maneuver. */
  maneuverLabel: string;
  /** `F 5.7m` for the collapsed line. */
  focusShortLabel: string | null;
  /** `Focus 5.72m` for the expanded row. */
  focusLongLabel: string | null;
  /** `Δ 0.45m` for the collapsed line. */
  offsetShortLabel: string | null;
  /** `Δ [+0.35, -0.02, -0.28]m` for the expanded row. */
  offsetVectorLabel: string | null;
  /** `16:9 Gate`. */
  gateLabel: string;
  target: ResolvedTargetInfo;
  /** `Start: 2.4s · Dur: 2.8s`. */
  timingLabel: string | null;
  /** The score's directorial staging note for the shot. */
  description: string;
}

const pad2 = (value: number): string => String(value).padStart(2, '0');

/** `Δ [+0.35, -0.02, -0.28]m` — every component carries an explicit sign. */
export function formatSignedVector3D(v?: Vec3): string {
  if (!v) return 'Δ [0.00, 0.00, 0.00]m';
  const part = (value: number): string => (value >= 0 ? '+' : '') + value.toFixed(2);
  return `Δ [${part(v.x)}, ${part(v.y)}, ${part(v.z)}]m`;
}

/** `16:9 Gate`, `2.39:1 Gate`… for the score's film gate. */
export function formatFilmGateLabel(aspectRatio: number): string {
  if (!aspectRatio || Number.isNaN(aspectRatio)) return '16:9 Gate';
  if (Math.abs(aspectRatio - 16 / 9) < 0.05) return '16:9 Gate';
  if (Math.abs(aspectRatio - 2.39) < 0.08 || Math.abs(aspectRatio - 2.35) < 0.08) {
    return '2.39:1 Gate';
  }
  if (Math.abs(aspectRatio - 4 / 3) < 0.05) return '4:3 Gate';
  if (Math.abs(aspectRatio - 1) < 0.05) return '1:1 Gate';
  if (Math.abs(aspectRatio - 9 / 16) < 0.05) return '9:16 Gate';
  return `${aspectRatio.toFixed(2)}:1 Gate`;
}

/** `Start: 2.4s · Dur: 2.8s`. */
export function formatShotTiming(startSec: number, endSec: number): string {
  const dur = Math.max(0, endSec - startSec);
  return `Start: ${startSec.toFixed(1)}s · Dur: ${dur.toFixed(1)}s`;
}

function entityTargetEntry(
  rawId: string,
  entities: readonly SceneEntityDef[],
): ResolvedTargetInfo {
  const trimmed = rawId.trim();
  const match = matchEntityTargetKey(
    trimmed,
    entities,
    (entity) => entity.id,
    (entity) => entity.label,
  );
  if (!match) return { label: trimmed, isEntity: false };
  const baseName = (match.item.label || match.item.id).trim();
  return {
    label: match.recognizedPart ? `${baseName} · ${match.recognizedPart}` : baseName,
    color: match.item.color,
    isEntity: true,
  };
}

/** A raw 3D point reads as its own coordinates. */
function pointLabel(v: Vec3): string {
  return `[${v.x.toFixed(1)}, ${v.y.toFixed(1)}, ${v.z.toFixed(1)}]`;
}

/**
 * Resolves a shot's look-at target into a display label and, when the target
 * names an entity, that entity's score colour. Supports entity identifiers
 * (`mark.chest`), several of them (`["lamp", "robert.chest"]`), raw 3D vectors
 * and the evaluated base target as a fallback.
 */
export function resolveShotTarget(
  target: TargetAnchor | undefined,
  entities: readonly SceneEntityDef[],
  baseTarget?: Vec3,
): ResolvedTargetInfo {
  if (typeof target === 'string') return entityTargetEntry(target, entities);

  if (Array.isArray(target) && target.length > 0) {
    let firstColor: string | undefined;
    let matchedCount = 0;
    const names = target.map((id) => {
      const entry = entityTargetEntry(String(id), entities);
      if (entry.isEntity) {
        matchedCount += 1;
        if (!firstColor) firstColor = entry.color;
      }
      return entry.label;
    });
    return { label: names.join(' + '), color: firstColor, isEntity: matchedCount > 0 };
  }

  if (target && typeof target === 'object' && 'x' in target) {
    return { label: pointLabel(target as Vec3), isEntity: false };
  }

  if (baseTarget) return { label: pointLabel(baseTarget), isEntity: false };

  return { label: 'Center Stage', isEntity: false };
}

/** Everything the shot pill shows for the frame's active shot. */
export function buildShotBreakdown(score: StageScore, frame: StageFrame): ShotBreakdown {
  const shot = frame.activeShot;
  const stageCam = frame.stageCamera;
  const dof = stageCam.dof;
  const offset = stageCam.targetOffset;
  const offsetMagnitude = offset ? Math.hypot(offset.x, offset.y, offset.z) : 0;
  const hasOffset = offsetMagnitude >= 0.01;
  const showFocus = dof.hasExplicitFocus || dof.enabled;

  const label = shot ? shot.label : score.title;
  const parts = splitShotLabel(label);

  return {
    shotTag: shot ? '#' + pad2(shot.shotNumber) : '#--',
    framing: parts.type,
    subject: parts.subject,
    label,
    lensLabel: Math.round(stageCam.transform.pose.focalLengthMm) + 'mm',
    apertureLabel: dof.enabled ? formatApertureFStop(dof.apertureFStop) : null,
    rigLabel: stageCam.rig ? stageCam.rig.type.replace('_', ' ') : null,
    maneuverLabel: stageCam.maneuver,
    focusShortLabel: showFocus ? 'F ' + dof.focusDistanceM.toFixed(1) + 'm' : null,
    focusLongLabel: showFocus ? 'Focus ' + dof.focusDistanceM.toFixed(2) + 'm' : null,
    offsetShortLabel: hasOffset ? 'Δ ' + offsetMagnitude.toFixed(2) + 'm' : null,
    offsetVectorLabel: hasOffset && offset ? formatSignedVector3D(offset) : null,
    gateLabel: formatFilmGateLabel(score.aspectRatio),
    target: resolveShotTarget(shot?.stageCamera?.target, score.entities, stageCam.baseTarget),
    timingLabel: shot ? formatShotTiming(shot.startSec, shot.endSec) : null,
    description: shot?.description ?? '',
  };
}
