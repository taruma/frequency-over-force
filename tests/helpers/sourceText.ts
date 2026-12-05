/**
 * Source-text helpers for the static audits: file listing, comment stripping and
 * CSS custom-property extraction. Node only — no browser, no React.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const repoRoot = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..');

/** Every file under \`dir\` whose name ends with one of \`extensions\`, depth first. */
export function listFiles(dir: string, extensions: readonly string[]): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listFiles(full, extensions));
    else if (extensions.some((extension) => entry.endsWith(extension))) out.push(full);
  }
  return out;
}

/** Removes comments while preserving string literals (so module specifiers survive). */
export function stripComments(src: string): string {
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
    if (c === '"' || c === "'" || c === '\x60') {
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
export function stripCommentsAndStrings(src: string): string {
  return stripComments(src).replace(/(['"\x60])(?:\\.|(?!\1)[^\\])*\1/g, '""');
}

/** Reads a file relative to the repository root. */
export function readRepoFile(relativePath: string): string {
  return readFileSync(resolve(repoRoot, relativePath), 'utf8');
}

/**
 * The \`--name: value\` custom properties declared in the first CSS block whose
 * opening matches \`blockStart\` (a regex that ends with the block's \`{\`). Throws
 * when the block is missing, so a renamed selector fails loudly instead of
 * comparing nothing.
 */
export function cssCustomProperties(source: string, blockStart: RegExp): Map<string, string> {
  const match = blockStart.exec(source);
  if (!match) throw new Error('No CSS block matches ' + String(blockStart));
  const open = match.index + match[0].length - 1;
  const end = source.indexOf('}', open);
  const out = new Map<string, string>();
  for (const declaration of source.slice(open + 1, end).matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) {
    out.set(declaration[1], declaration[2].trim());
  }
  return out;
}
