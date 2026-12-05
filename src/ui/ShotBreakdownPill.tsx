import { useState } from 'react';
import type { StageFrame, StageScore } from '../core/stage';
import {
  ApertureIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ClockIcon,
  CompassIcon,
  CrosshairIcon,
} from './icons';
import { buildShotBreakdown } from './shotBreakdown';
import { UI_TOKENS } from './tokens';

export interface ShotBreakdownPillProps {
  score: StageScore;
  /** The ~10Hz UI snapshot frame: the pill is Tier 2 and never reads the 60fps path. */
  frame: StageFrame;
  /** The pill starts collapsed; the state then survives orbit, playback and view switches. */
  defaultExpanded?: boolean;
}

const DOT = '·';
const BAR = '|';

/**
 * The active shot as a pill at the top of the diorama: collapsed it is the shot
 * number, its label and one line of lens tokens; expanded it adds the optics and
 * rig row, the look-at target with its offset and timing, and the score's staging
 * note.
 *
 * It belongs to the stage, not to the HUD: no panel setting hides it, and it paints
 * above the windows so an expanded pill is never cut off by one.
 *
 * Shape adapted from stageflow/stageplay `src/ui/ShotBreakdownHud.tsx` (read-only
 * reference), restyled with this app's Warm Stone tokens.
 */
export function ShotBreakdownPill({ score, frame, defaultExpanded = false }: ShotBreakdownPillProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const shot = buildShotBreakdown(score, frame);
  const mountToken = shot.rigLabel ?? shot.maneuverLabel;
  // One string, so the row reads as a single phrase instead of two text nodes.
  const mountText = shot.rigLabel
    ? shot.rigLabel + ' ' + DOT + ' ' + shot.maneuverLabel
    : shot.maneuverLabel;

  return (
    <div className={
        'pointer-events-none absolute left-1/2 top-3 z-40 flex ' +
        UI_TOKENS.size.shotPill +
        ' -translate-x-1/2 justify-center'
      }>
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
        title={expanded ? 'Collapse shot details' : 'Expand shot details'}
        className={
          'obs-hud-panel pointer-events-auto flex w-full min-w-0 cursor-pointer flex-col gap-1.5 rounded-2xl border border-border-main px-3.5 py-2.5 text-left ' +
          UI_TOKENS.motion.colors +
          ' hover:border-border-control focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--focus-ring)]'
        }
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 rounded-md bg-btn-primary-bg px-1.5 py-0.5 font-mono text-mini font-bold text-btn-primary-text shadow-raised">
            {shot.shotTag}
          </span>
          <span className="min-w-0 flex-1 truncate text-xs">
            <span className="font-semibold text-text-main">{shot.framing}</span>
            {shot.subject && <span className="text-text-muted">{' ' + shot.subject}</span>}
          </span>
          {expanded ? (
            <ChevronDownIcon className="h-3.5 w-3.5 shrink-0 text-text-faint" />
          ) : (
            <ChevronRightIcon className="h-3.5 w-3.5 shrink-0 text-text-faint" />
          )}
        </span>

        {expanded ? (
          <span className="flex flex-col gap-2 pt-0.5">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-normal text-text-muted">
              <span className="flex items-center gap-1 font-semibold text-text-main">
                <ApertureIcon className="h-3 w-3 text-[var(--phase-logic-text)]" />
                {shot.lensLabel +
                  ' Prime' +
                  (shot.apertureLabel ? ' ' + DOT + ' ' + shot.apertureLabel : '') +
                  ' ' +
                  DOT +
                  ' ' +
                  shot.gateLabel}
              </span>
              <span aria-hidden="true" className="text-border-main">
                {BAR}
              </span>
              <span className="flex items-center gap-1 font-semibold uppercase text-[var(--phase-intent-text)]">
                <CompassIcon className="h-3 w-3" />
                {mountText}
              </span>
              {shot.focusLongLabel && (
                <>
                  <span aria-hidden="true" className="text-border-main">
                    {BAR}
                  </span>
                  <span className="font-semibold text-[var(--phase-aesthetic-text)]">
                    {shot.focusLongLabel}
                  </span>
                </>
              )}
            </span>

            <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-border-subtle pt-1.5 font-mono text-mini text-text-muted">
              <span className="flex shrink-0 items-center gap-1.5">
                <CrosshairIcon className="h-3 w-3 text-[var(--phase-logic-text)]" />
                {shot.target.color && (
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0 rounded-full shadow-raised"
                    style={{ backgroundColor: shot.target.color }}
                  />
                )}
                <span className="font-semibold text-text-main">{shot.target.label}</span>
              </span>
              {shot.offsetVectorLabel && (
                <>
                  <span aria-hidden="true" className="text-border-main">
                    {BAR}
                  </span>
                  <span className="shrink-0 font-medium text-[var(--phase-logic-text)]">
                    {shot.offsetVectorLabel}
                  </span>
                </>
              )}
              {shot.timingLabel && (
                <>
                  <span aria-hidden="true" className="text-border-main">
                    {BAR}
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    <ClockIcon className="h-3 w-3 text-text-faint" />
                    {shot.timingLabel}
                  </span>
                </>
              )}
            </span>

            {shot.description && (
              <span className="block border-t border-border-subtle pt-1.5 font-sans text-normal italic leading-relaxed text-text-muted">
                {shot.description}
              </span>
            )}
          </span>
        ) : (
          <span className="flex min-w-0 items-center gap-1.5 truncate font-mono text-mini text-text-muted">
            <span className="shrink-0 font-semibold text-text-main">{shot.lensLabel}</span>
            {shot.apertureLabel && (
              <>
                <span aria-hidden="true" className="text-text-faint opacity-50">
                  {DOT}
                </span>
                <span className="shrink-0 font-medium">{shot.apertureLabel}</span>
              </>
            )}
            <span aria-hidden="true" className="text-text-faint opacity-50">
              {DOT}
            </span>
            <span className="shrink-0 font-semibold uppercase text-[var(--phase-intent-text)]">
              {mountToken}
            </span>
            {shot.focusShortLabel && (
              <>
                <span aria-hidden="true" className="text-text-faint opacity-50">
                  {DOT}
                </span>
                <span className="shrink-0 font-semibold text-[var(--phase-aesthetic-text)]">
                  {shot.focusShortLabel}
                </span>
              </>
            )}
            {shot.offsetShortLabel && (
              <>
                <span aria-hidden="true" className="text-text-faint opacity-50">
                  {DOT}
                </span>
                <span className="shrink-0 font-semibold text-[var(--phase-logic-text)]">
                  {shot.offsetShortLabel}
                </span>
              </>
            )}
          </span>
        )}
      </button>
    </div>
  );
}
