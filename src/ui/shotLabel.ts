/**
 * Splits a StageFlow shot label into its framing type and its subject.
 *
 * Score labels read `<framing> <who> — <beat>` ("OTS Mark — Spikes", "Wide
 * Master — Opening"), so the leading framing token is lifted from a fixed
 * cinematography vocabulary and everything after it is the subject. Labels that
 * do not start with a known framing token fall back to the em-dash split, and a
 * label with neither keeps its whole text as the type.
 *
 * Pure module: no React, DOM or browser imports, so it is unit-testable.
 */

/** Framing vocabulary, longest first so `Wide Master` wins over `Wide`. */
const FRAMING_TYPES: readonly string[] = [
  'Extreme Wide Shot',
  'Extreme Close-Up',
  'Medium Close-Up',
  'Med-Wide Two-Shot',
  'Wide Master',
  'Two-Shot',
  'Insert',
  'Wide',
  'EWS',
  'ECU',
  'OTS',
  'POV',
  'MCU',
  'WS',
  'MS',
  'CU',
];

const EM_DASH = '—';

export interface ShotLabelParts {
  /** Framing type exactly as the score spells it, e.g. `OTS`, `CU`, `Wide Master`. */
  type: string;
  /** Who and what the shot covers, e.g. `Mark — Spikes`. Empty when the label carries no subject. */
  subject: string;
}

/** True for a space or any control whitespace, without pulling in a regex. */
function isWhitespaceAt(text: string, index: number): boolean {
  const code = text.charCodeAt(index);
  return !Number.isNaN(code) && code <= 32;
}

/** Returns the authored framing prefix when the label starts with one, otherwise null. */
function matchFraming(label: string): string | null {
  const lower = label.toLowerCase();
  for (const framing of FRAMING_TYPES) {
    const candidate = framing.toLowerCase();
    if (lower.startsWith(candidate) && isWhitespaceAt(label, candidate.length)) {
      return label.slice(0, framing.length);
    }
  }
  return null;
}

/** Drops the separator the score puts between the type and the subject. */
function stripLeadingDash(value: string): string {
  const trimmed = value.trim();
  return trimmed.startsWith(EM_DASH) ? trimmed.slice(EM_DASH.length).trim() : trimmed;
}

export function splitShotLabel(label: string): ShotLabelParts {
  const trimmed = label.trim();
  if (!trimmed) return { type: '', subject: '' };

  const framing = matchFraming(trimmed);
  if (framing) {
    return { type: framing, subject: stripLeadingDash(trimmed.slice(framing.length)) };
  }

  const dash = trimmed.indexOf(EM_DASH);
  if (dash > 0 && dash < trimmed.length - EM_DASH.length) {
    return {
      type: trimmed.slice(0, dash).trim(),
      subject: trimmed.slice(dash + EM_DASH.length).trim(),
    };
  }

  return { type: trimmed, subject: '' };
}
