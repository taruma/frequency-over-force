import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot } from './helpers/loadSources';
import { extractCallWindows, findFunctionBody, firstArgument, stripComments } from './helpers/stripTs';

function listFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listFiles(full));
    else if (entry.endsWith('.ts') || entry.endsWith('.tsx')) out.push(full);
  }
  return out;
}

/**
 * Patterns that must never appear inside a 60fps `useFrame` callback: React state
 * setters (per-frame re-render churn) and per-frame allocations.
 */
const FORBIDDEN: ReadonlyArray<{ label: string; pattern: RegExp }> = [
  { label: 'React state setter', pattern: /\bset[A-Z][A-Za-z0-9_]*\s*\(/ },
  { label: 'useState call', pattern: /\buseState\s*\(/ },
  {
    label: 'per-frame THREE allocation',
    pattern:
      /\bnew\s+(?:THREE\.)?(?:Vector3|Quaternion|Matrix4|Euler|Color|Object3D|Group|Mesh|BufferGeometry|BufferAttribute|BoxGeometry|PlaneGeometry|SphereGeometry|CylinderGeometry|MeshBasicMaterial|MeshStandardMaterial|LineBasicMaterial)\b/,
  },
  { label: 'array higher-order call', pattern: /\.(?:map|filter|flatMap|reduce|forEach)\s*\(/ },
  { label: 'Object.keys/values/entries', pattern: /\bObject\.(?:keys|values|entries)\s*\(/ },
  { label: 'JSON round-trip', pattern: /\bJSON\.(?:stringify|parse)\s*\(/ },
  { label: 'spread allocation', pattern: /\.\.\./ },
];

const stageFiles = listFiles(join(repoRoot, 'src', 'stage'));
const hookFiles = listFiles(join(repoRoot, 'src', 'hooks'));
const mediaFiles = listFiles(join(repoRoot, 'src', 'media'));

interface Finding {
  file: string;
  label: string;
  snippet: string;
}

function auditUseFrameCalls(files: string[]): { callbacks: number; findings: Finding[] } {
  let callbacks = 0;
  const findings: Finding[] = [];

  for (const file of files) {
    const src = stripComments(readFileSync(file, 'utf8'));
    const windows = extractCallWindows(src, 'useFrame');
    for (const window of windows) {
      callbacks += 1;
      const first = firstArgument(window, 'useFrame');
      let body = window;

      if (/^[A-Za-z_$][\w$]*$/.test(first)) {
        const resolved = findFunctionBody(src, first);
        if (!resolved) {
          findings.push({
            file: relative(repoRoot, file),
            label: 'unresolvable useFrame callback',
            snippet: `useFrame(${first}, ...) — declare it in the same file so the audit can see it`,
          });
          continue;
        }
        body = resolved;
      }

      for (const rule of FORBIDDEN) {
        if (rule.pattern.test(body)) {
          findings.push({
            file: relative(repoRoot, file),
            label: rule.label,
            snippet: (body.match(rule.pattern)?.[0] ?? '').slice(0, 60),
          });
        }
      }
    }
  }

  return { callbacks, findings };
}

describe('60fps zero-churn audit (Phase 2 gate)', () => {
  it('finds useFrame callbacks in the stage layer', () => {
    expect(stageFiles.length).toBeGreaterThan(0);
    const { callbacks } = auditUseFrameCalls(stageFiles);
    expect(callbacks).toBeGreaterThan(0);
  });

  it('never calls a React state setter or allocates inside a useFrame callback', () => {
    const { findings } = auditUseFrameCalls([...stageFiles, ...hookFiles]);
    expect(findings).toEqual([]);
  });

  it('evaluates the frame at the EVALUATE_FRAME priority', () => {
    const sources = stageFiles.map((file) => stripComments(readFileSync(file, 'utf8')));
    const ticks = sources.filter((src) =>
      extractCallWindows(src, 'useFrame').some((window) =>
        window.includes('STAGE_FRAME_PRIORITY.EVALUATE_FRAME'),
      ),
    );
    expect(ticks.length).toBeGreaterThan(0);
  });

  it('keeps the media layer free of render-loop callbacks', () => {
    for (const file of mediaFiles) {
      const src = stripComments(readFileSync(file, 'utf8'));
      expect(extractCallWindows(src, 'useFrame')).toEqual([]);
    }
  });
});
