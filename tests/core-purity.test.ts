import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const repoRoot = resolve(fileURLToPath(new URL('.', import.meta.url)), '..');
const coreRoot = join(repoRoot, 'src', 'core');

function listTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listTsFiles(full));
    else if (entry.endsWith('.ts') || entry.endsWith('.tsx')) out.push(full);
  }
  return out;
}

/** Removes comments while preserving string literals (so module specifiers survive). */
function stripComments(src: string): string {
  let out = '';
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    const next = src[i + 1];
    if (c === '/' && next === '/') {
      while (i < src.length && src[i] !== '\n') i += 1;
      continue;
    }
    if (c === '/' && next === '*') {
      i += 2;
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i += 1;
      i += 2;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      const quote = c;
      out += c;
      i += 1;
      while (i < src.length && src[i] !== quote) {
        if (src[i] === '\\') {
          out += src[i];
          i += 1;
        }
        out += src[i];
        i += 1;
      }
      out += quote;
      i += 1;
      continue;
    }
    out += c;
    i += 1;
  }
  return out;
}

/** Removes comments AND string contents, leaving only code tokens. */
function stripCommentsAndStrings(src: string): string {
  return stripComments(src).replace(/(['"`])(?:\\.|(?!\1)[^\\])*\1/g, '""');
}

const FORBIDDEN_MODULES = new Set(['react', 'react-dom', 'three', 'react/jsx-runtime']);
const FORBIDDEN_GLOBALS = [
  'window',
  'document',
  'performance',
  'navigator',
  'localStorage',
  'sessionStorage',
  'requestAnimationFrame',
  'setInterval',
  'setTimeout',
];

describe('src/core purity', () => {
  const files = listTsFiles(coreRoot);

  it('finds core files to check', () => {
    expect(files.length).toBeGreaterThan(10);
  });

  it('imports nothing from react, react-dom or three', () => {
    const offenders: string[] = [];
    for (const file of files) {
      const src = stripComments(readFileSync(file, 'utf8'));
      const specs = [
        ...src.matchAll(/from\s+['"]([^'"]+)['"]/g),
        ...src.matchAll(/import\s+['"]([^'"]+)['"]/g),
      ].map((m) => m[1]);
      for (const spec of specs) {
        if (FORBIDDEN_MODULES.has(spec) || spec.startsWith('@react-three/')) {
          offenders.push(`${relative(repoRoot, file)} -> ${spec}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('touches no browser globals', () => {
    const offenders: string[] = [];
    for (const file of files) {
      const code = stripCommentsAndStrings(readFileSync(file, 'utf8'));
      for (const global of FORBIDDEN_GLOBALS) {
        if (new RegExp(`\\b${global}\\b`).test(code)) {
          offenders.push(`${relative(repoRoot, file)} -> ${global}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});
