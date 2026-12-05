import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot } from './helpers/loadSources';
import { stripComments } from './helpers/stripTs';

const read = (relativePath: string) =>
  stripComments(readFileSync(resolve(repoRoot, relativePath), 'utf8'));

/**
 * The film host node lives in the HUD layer, which mounts after the first commit.
 * If the clock picks its driver from a plain ref, it reads null, silently chooses
 * the procedural clock and the YouTube film never plays for the whole session.
 */
describe('film host wiring (YouTube clock source)', () => {
  it('defers driver creation until the film host node exists', () => {
    const src = read('src/hooks/useMediaClock.ts');
    expect(src).toContain('container: HTMLElement | null');
    expect(src).toContain('if (!forceProcedural && youtubeId && !container)');
    expect(src).toContain('}, [youtubeId, forceProcedural, container]);');
  });

  it('never reads the host through a plain ref', () => {
    const src = read('src/hooks/useMediaClock.ts');
    expect(src).not.toContain('youtubeContainerRef');
  });

  it('hands the clock a stable callback-ref node from the app shell', () => {
    const src = read('src/app/ObservatoryApp.tsx');
    expect(src).toContain('const handleFilmHost = useCallback(');
    expect(src).toContain('container: filmHost');
    expect(src).toContain('onContainer={handleFilmHost}');
  });

  it('mounts the persistent host through the callback ref', () => {
    const src = read('src/ui/FilmPanel.tsx');
    expect(src).toContain('ref={onContainer}');
    expect(src).not.toContain('RefObject');
  });

  it('keeps the film header free of the camera toggle and replay', () => {
    const film = read('src/ui/FilmPanel.tsx');
    expect(film).not.toContain('onReplay');
    expect(film).not.toContain('isStagePov');
    expect(film).not.toContain('onCompare');
    expect(film).not.toContain('Stage POV');
    expect(film).not.toContain('Scripted');
  });

  it('surfaces player errors over the film without unmounting the host', () => {
    const app = read('src/app/ObservatoryApp.tsx');
    expect(app).toContain('error={hudPlayerError}');
    const film = read('src/ui/FilmPanel.tsx');
    expect(film).toContain('role="alert"');
    expect(film).toContain('ref={onContainer}');
  });
});
