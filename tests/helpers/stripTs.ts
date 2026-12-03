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
export function stripCommentsAndStrings(src: string): string {
  return stripComments(src).replace(/(['"`])(?:\\.|(?!\1)[^\\])*\1/g, '""');
}

/** Returns the source span of every `<callee>(...)` call, paren-matched. */
export function extractCallWindows(src: string, callee: string): string[] {
  const windows: string[] = [];
  let i = 0;
  for (;;) {
    const idx = src.indexOf(`${callee}(`, i);
    if (idx === -1) break;
    const prev = idx > 0 ? src[idx - 1] : '';
    if (prev && /[A-Za-z0-9_$.]/.test(prev)) {
      i = idx + callee.length;
      continue;
    }
    let depth = 0;
    let quote: string | null = null;
    let j = idx + callee.length;
    for (; j < src.length; j += 1) {
      const c = src[j];
      if (quote) {
        if (c === '\\') {
          j += 1;
          continue;
        }
        if (c === quote) quote = null;
        continue;
      }
      if (c === '"' || c === "'" || c === '`') {
        quote = c;
        continue;
      }
      if (c === '(') depth += 1;
      else if (c === ')') {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    windows.push(src.slice(idx, j + 1));
    i = j + 1;
  }
  return windows;
}

/** First top-level argument of a call window like `useFrame(cb, -2)`. */
export function firstArgument(window: string, callee: string): string {
  const start = window.indexOf(`${callee}(`) + callee.length + 1;
  let depth = 0;
  let quote: string | null = null;
  for (let j = start; j < window.length; j += 1) {
    const c = window[j];
    if (quote) {
      if (c === '\\') {
        j += 1;
        continue;
      }
      if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      quote = c;
      continue;
    }
    if (c === '(' || c === '[' || c === '{') depth += 1;
    else if (c === ')' || c === ']' || c === '}') {
      if (depth === 0) return window.slice(start, j).trim();
      depth -= 1;
    } else if (c === ',' && depth === 0) {
      return window.slice(start, j).trim();
    }
  }
  return window.slice(start, -1).trim();
}

/**
 * Resolves the body of a named function declared in the same file, so a
 * `useFrame(tick, -2)` callback stays auditable.
 */
export function findFunctionBody(src: string, name: string): string | null {
  const patterns = [
    new RegExp(`function\\s+${name}\\s*\\(`),
    new RegExp(`(?:const|let|var)\\s+${name}\\s*=\\s*(?:async\\s*)?(?:function\\s*)?\\(`),
    new RegExp(`(?:const|let|var)\\s+${name}\\s*=\\s*(?:async\\s*)?[A-Za-z_$][\\w$]*\\s*=>`),
  ];
  for (const re of patterns) {
    const match = re.exec(src);
    if (!match) continue;
    const afterHeader = match.index + match[0].length;
    const braceIndex = src.indexOf('{', afterHeader);
    const terminator = src.search(new RegExp(`[;\\n]`, 'g'));
    void terminator;
    if (braceIndex === -1) {
      const end = src.indexOf(';', afterHeader);
      return src.slice(afterHeader, end === -1 ? src.length : end);
    }
    let depth = 0;
    let quote: string | null = null;
    for (let j = braceIndex; j < src.length; j += 1) {
      const c = src[j];
      if (quote) {
        if (c === '\\') {
          j += 1;
          continue;
        }
        if (c === quote) quote = null;
        continue;
      }
      if (c === '"' || c === "'" || c === '`') {
        quote = c;
        continue;
      }
      if (c === '{') depth += 1;
      else if (c === '}') {
        depth -= 1;
        if (depth === 0) return src.slice(braceIndex, j + 1);
      }
    }
  }
  return null;
}
