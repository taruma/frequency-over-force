import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ANIMATABLE_PROPERTIES,
  CONTAINER_KEYS,
  ELEVATION,
  INSET_ELEVATION,
  MOTION_DURATIONS,
  MOTION_EASINGS,
  RADII,
  SPACING_KEYS,
  TRACKING,
  TYPE_STEPS,
} from '../src/design';
import {
  cssCustomProperties,
  listFiles,
  readRepoFile,
  repoRoot,
  stripComments,
} from './helpers/sourceText';

/**
 * Scale adoption: outside src/design no class may carry a literal design value,
 * and every named step must be one the design layer declares (or a Tailwind
 * default that is not one of this app's scales).
 *
 * Out of scope, deliberately: line heights (leading-[1.45]), grid templates
 * (grid-cols-[30px_minmax(0,1fr)]), container-query variants (@min-[360px]:) and
 * colour references to semantic custom properties (text-[var(--phase-logic-text)]).
 */

/** Utility families whose bracket value must never be a literal. */
const ARBITRARY_FAMILIES = [
  'inset-shadow', 'min-h', 'min-w', 'max-h', 'max-w', 'gap-x', 'gap-y', 'inset-x', 'inset-y',
  'space-x', 'space-y', 'rounded', 'shadow', 'duration', 'tracking', 'delay', 'ease',
  'text', 'size', 'h', 'w', 'p', 'px', 'py', 'pt', 'pr', 'pb', 'pl',
  'm', 'mx', 'my', 'mt', 'mr', 'mb', 'ml', 'gap', 'inset', 'top', 'right', 'bottom', 'left',
];

/** Utility families whose name is a size step. */
const SIZE_FAMILIES = ['min-h', 'min-w', 'max-h', 'max-w', 'size', 'h', 'w'];

/** Utility families whose name is a spacing step. */
const SPACING_FAMILIES = [
  'gap-x', 'gap-y', 'inset-x', 'inset-y', 'space-x', 'space-y', 'inset', 'gap',
  'top', 'right', 'bottom', 'left', 'p', 'px', 'py', 'pt', 'pr', 'pb', 'pl',
  'm', 'mx', 'my', 'mt', 'mr', 'mb', 'ml',
];

const family = (families: readonly string[], value: string): RegExp =>
  new RegExp('(?<![\\w.-])(?:' + families.join('|') + ')-' + value, 'g');

const ARBITRARY = family(ARBITRARY_FAMILIES, '\\[([^\\]]+)\\]');
const SIZE = family(SIZE_FAMILIES, '([a-z0-9][a-z0-9./-]*)');
const SPACING = family(SPACING_FAMILIES, '([a-z0-9][a-z0-9./-]*)');
const TEXT = /(?<![\w.-])text-([a-z0-9][a-z0-9./-]*)/g;
const ROUNDED = /(?<![\w.-])rounded-([a-z0-9][a-z0-9-]*)/g;
const SHADOW = /(?<![\w.-])shadow-([a-z0-9][a-z0-9-]*)/g;
const INSET_SHADOW = /(?<![\w.-])inset-shadow-([a-z0-9][a-z0-9-]*)/g;
const LETTER_SPACING = /(?<![\w.-])tracking-([a-z0-9][a-z0-9-]*)/g;
const MOTION = /(?<![\w.-])motion-([a-z0-9][a-z0-9-]*)/g;
const DURATION = /(?<![\w.-])duration-([a-z0-9][a-z0-9-]*)/g;
const EASE = /(?<![\w.-])ease-([a-z0-9][a-z0-9-]*)/g;
const ANIMATE = /(?<![\w.-])animate-([a-z0-9][a-z0-9-]*)/g;
const TRANSITION_NAMED = /(?<![\w.-])transition-([a-z0-9][a-z0-9-]*)/g;
const TRANSITION_LIST = /(?<![\w.-])transition-\[([^\]]+)\]/g;
/** A bare utility hides its property list; a TS property named transition does not count. */
const TRANSITION_BARE_TS = /(?<![\w.-])transition(?![\w-])(?!:)/g;
const TRANSITION_BARE_CSS = /(?<![\w.-])transition(?![\w-])/g;

const TYPE_NAMES = new Set(Object.keys(TYPE_STEPS));
const SIZE_NAMES = new Set([...Object.keys(SPACING_KEYS), ...Object.keys(CONTAINER_KEYS)]);
const SPACING_NAMES = new Set(Object.keys(SPACING_KEYS));
const RADIUS_NAMES = new Set(Object.keys(RADII));
const ELEVATION_NAMES = new Set(Object.keys(ELEVATION));
const INSET_SHADOW_NAMES = new Set(Object.keys(INSET_ELEVATION));
const TRACKING_NAMES = new Set(Object.keys(TRACKING));
const MOTION_NAMES = new Set(Object.keys(MOTION_DURATIONS));
const EASING_NAMES = new Set(Object.keys(MOTION_EASINGS));
const ANIMATABLE = new Set<string>(ANIMATABLE_PROPERTIES);

const TAILWIND_TYPE = new Set(['base', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl', '6xl', '7xl', '8xl', '9xl']);
const TAILWIND_TRACKING = new Set(['tighter', 'tight', 'normal', 'wide', 'wider', 'widest']);
const TAILWIND_SIZE = /^(?:\d+(?:\.\d+)?(?:\/\d+)?|px|0|auto|full|fit|min|max|none|dvh|dvw|svh|svw|lvh|lvw|screen)$/;
const TAILWIND_CONTAINER = new Set([
  'xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl', '6xl', '7xl', 'prose',
  'screen', 'screen-sm', 'screen-md', 'screen-lg', 'screen-xl', 'screen-2xl',
]);
const ROUNDED_CORNERS = new Set([
  't', 'b', 'l', 'r', 's', 'e', 'tl', 'tr', 'bl', 'br', 'ss', 'se', 'es', 'ee', 'x', 'y',
]);
const TEXT_OTHER = new Set([
  'left', 'center', 'right', 'justify', 'start', 'end', 'wrap', 'nowrap', 'balance', 'pretty',
  'ellipsis', 'clip',
]);
const BUILTIN_COLOR = new Set(['white', 'black', 'transparent', 'current', 'inherit']);
const TRANSITION_OTHER = new Set([
  'none', 'colors', 'opacity', 'transform', 'shadow',
  'property', 'duration', 'timing-function', 'delay', 'behavior',
]);

const THEME_COLOR_NAMES = new Set(
  [...cssCustomProperties(readRepoFile('src/design/tokens.generated.css'), /^@theme\s*\{/m).keys()]
    .filter((name) => name.startsWith('--color-'))
    .map((name) => name.slice('--color-'.length)),
);

/**
 * Literal design values, raw easing curves and transitions whose property list
 * is not the declared allowlist. Applies to every source file.
 */
export function auditLiteralValues(file: string, source: string): string[] {
  const text = stripComments(source);
  const violations: string[] = [];
  const flag = (token: string): void => {
    violations.push(file + ': ' + token);
  };

  for (const match of text.matchAll(ARBITRARY)) {
    // A reference to a semantic custom property is the point of the token layer.
    if (match[1].trimStart().startsWith('var(')) continue;
    flag(match[0]);
  }

  for (const match of text.matchAll(TRANSITION_LIST)) {
    for (const property of match[1].split(',').map((part) => part.trim())) {
      if (!ANIMATABLE.has(property)) flag(match[0] + ' -> ' + property);
    }
  }

  for (const match of text.matchAll(DURATION)) flag(match[0]);
  for (const match of text.matchAll(ANIMATE)) flag(match[0]);

  for (const match of text.matchAll(TRANSITION_NAMED)) {
    if (!TRANSITION_OTHER.has(match[1])) flag(match[0]);
  }

  const bare = file.endsWith('.css') ? TRANSITION_BARE_CSS : TRANSITION_BARE_TS;
  for (const match of text.matchAll(bare)) flag(match[0]);

  if (text.includes('cubic-bezier(')) flag('cubic-bezier(');

  return violations;
}

/** Named steps that the design layer does not declare. Applies where class names can appear. */
export function auditNamedSteps(file: string, source: string): string[] {
  const text = stripComments(source);
  const violations: string[] = [];
  const flag = (token: string): void => {
    violations.push(file + ': ' + token);
  };

  for (const match of text.matchAll(SIZE)) {
    const name = match[1];
    if (!SIZE_NAMES.has(name) && !TAILWIND_SIZE.test(name) && !TAILWIND_CONTAINER.has(name)) {
      flag(match[0]);
    }
  }

  for (const match of text.matchAll(SPACING)) {
    const name = match[1];
    // `inset-shadow-*` is elevation; the inset-shadow rule below owns it.
    if (name.startsWith('shadow-')) continue;
    if (!SPACING_NAMES.has(name) && !TAILWIND_SIZE.test(name)) flag(match[0]);
  }

  for (const match of text.matchAll(TEXT)) {
    const name = match[1].split('/')[0];
    const known =
      TYPE_NAMES.has(name) ||
      TAILWIND_TYPE.has(name) ||
      TEXT_OTHER.has(name) ||
      BUILTIN_COLOR.has(name) ||
      THEME_COLOR_NAMES.has(name);
    if (!known) flag(match[0]);
  }

  for (const match of text.matchAll(ROUNDED)) {
    const last = match[1].split('-').pop() as string;
    const known = RADIUS_NAMES.has(last) || ROUNDED_CORNERS.has(last);
    if (!known && last !== 'none' && last !== 'full') flag(match[0]);
  }

  for (const match of text.matchAll(INSET_SHADOW)) {
    if (!INSET_SHADOW_NAMES.has(match[1]) && match[1] !== 'none') flag(match[0]);
  }

  for (const match of text.matchAll(SHADOW)) {
    if (!ELEVATION_NAMES.has(match[1]) && match[1] !== 'none') flag(match[0]);
  }

  for (const match of text.matchAll(LETTER_SPACING)) {
    if (!TRACKING_NAMES.has(match[1]) && !TAILWIND_TRACKING.has(match[1])) flag(match[0]);
  }

  for (const match of text.matchAll(MOTION)) {
    if (!MOTION_NAMES.has(match[1])) flag(match[0]);
  }

  for (const match of text.matchAll(EASE)) {
    if (!EASING_NAMES.has(match[1])) flag(match[0]);
  }

  return violations;
}

const srcRoot = join(repoRoot, 'src');
const designDir = join('src', 'design');
const appFiles = listFiles(srcRoot, ['.ts', '.tsx', '.css']).filter(
  (file) => !relative(repoRoot, file).startsWith(designDir),
);
/** Class names live in components, stylesheets and the token layer. */
const classFiles = appFiles.filter(
  (file) => file.endsWith('.tsx') || file.endsWith('.css') || file.endsWith(join('ui', 'tokens.ts')),
);

describe('scale adoption', () => {
  it('scans the app source', () => {
    expect(appFiles.length).toBeGreaterThan(40);
    expect(classFiles.some((file) => file.endsWith(join('ui', 'tokens.ts')))).toBe(true);
  });

  it('carries no literal design value outside src/design', () => {
    const offenders: string[] = [];
    for (const file of appFiles) {
      const name = relative(repoRoot, file);
      offenders.push(...auditLiteralValues(name, readRepoFile(name)));
    }
    expect(offenders).toEqual([]);
  });

  it('uses only declared steps for type, size, radius, elevation, tracking and motion', () => {
    const offenders: string[] = [];
    for (const file of classFiles) {
      const name = relative(repoRoot, file);
      offenders.push(...auditNamedSteps(name, readRepoFile(name)));
    }
    expect(offenders).toEqual([]);
  });
});

describe('scale adoption scanner', () => {
  it('accepts declared steps', () => {
    const source =
      'className="text-mini h-ctl-mini rounded-lg shadow-raised inset-shadow-pressed tracking-lane ' +
      'motion-fast ease-out transition-colors max-w-copy w-needle min-w-cue-bar mt-arrow-nudge ' +
      'text-text-muted text-white/70 rounded-full h-4 w-1/2 max-w-md"';
    expect(auditNamedSteps('fixture.tsx', source)).toEqual([]);
    expect(auditLiteralValues('fixture.tsx', source)).toEqual([]);
  });

  it('rejects literal design values', () => {
    const source =
      'className="text-[10px] w-[1.5px] mt-[3px] rounded-[2px] shadow-[0_1px_2px_#000] ' +
      'duration-[150ms] tracking-[0.14em]"';
    expect(auditLiteralValues('fixture.tsx', source)).toEqual([
      'fixture.tsx: text-[10px]',
      'fixture.tsx: w-[1.5px]',
      'fixture.tsx: mt-[3px]',
      'fixture.tsx: rounded-[2px]',
      'fixture.tsx: shadow-[0_1px_2px_#000]',
      'fixture.tsx: duration-[150ms]',
      'fixture.tsx: tracking-[0.14em]',
    ]);
  });

  it('rejects raw easing curves, all-property transitions and every duration utility', () => {
    const source = [
      'const curve = "cubic-bezier(0.16, 1, 0.3, 1)";',
      'const cls = "transition-all duration-200 animate-pulse transition";',
    ].join('\n');
    expect(auditLiteralValues('fixture.tsx', source)).toEqual([
      'fixture.tsx: duration-200',
      'fixture.tsx: animate-pulse',
      'fixture.tsx: transition-all',
      'fixture.tsx: transition',
      'fixture.tsx: cubic-bezier(',
    ]);
  });

  it('rejects undeclared names', () => {
    const source =
      'className="text-tinny h-ctl-large rounded-3xl shadow-inner tracking-huge motion-quick ease-linear"';
    expect(auditNamedSteps('fixture.tsx', source)).toEqual([
      'fixture.tsx: h-ctl-large',
      'fixture.tsx: text-tinny',
      'fixture.tsx: rounded-3xl',
      'fixture.tsx: shadow-inner',
      'fixture.tsx: tracking-huge',
      'fixture.tsx: motion-quick',
      'fixture.tsx: ease-linear',
    ]);
  });

  it('allows references to semantic custom properties', () => {
    const source =
      'className="text-[var(--phase-logic-text)] bg-[var(--source-match-bg)] ring-[var(--tok-continuity)]"';
    expect(auditLiteralValues('fixture.tsx', source)).toEqual([]);
  });

  it('flags a stylesheet transition shorthand but not a property named transition', () => {
    expect(auditLiteralValues('fixture.css', '.a { transition: opacity 1s; }')).toEqual([
      'fixture.css: transition',
    ]);
    expect(
      auditLiteralValues('fixture.ts', 'interface Frame { transition: CameraTransitionKind }'),
    ).toEqual([]);
  });
});
