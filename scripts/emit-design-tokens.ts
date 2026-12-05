import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDesignTokensCss } from '../src/design/css';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outFile = resolve(root, 'src/design/tokens.generated.css');

const css = buildDesignTokensCss();
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, css, 'utf8');

console.log('[design] tokens written to src/design/tokens.generated.css');
