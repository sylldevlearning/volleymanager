/**
 * 1.3 step 2.1 (docs/plans/1.3.md §0, 30/11/2026): rotation is free on every
 * device, phones included. No orientation lock, no native module: the layout
 * follows the space the window has.
 */
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { MODAL_ORIENTATIONS, isLandscape, orientationOf } from '../src/hooks/useOrientation';

const root = path.join(__dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

it('app.json lets every device rotate', () => {
  const app = JSON.parse(read('app.json'));
  expect(app.expo.orientation).toBe('default');
});

it('no orientation lock at runtime', () => {
  const pkg = JSON.parse(read('package.json'));
  expect(pkg.dependencies['expo-screen-orientation']).toBeUndefined();
  let hits = '';
  try {
    hits = execSync('git grep -l "lockAsync\\|screen-orientation" -- app src', { cwd: root, encoding: 'utf8' });
  } catch {
    // git grep exits with 1 when nothing matches
  }
  expect(hits).toBe('');
});

describe('orientation comes from width and height, not from the device type', () => {
  it.each([
    [360, 640, 'portrait'], // Galaxy S7
    [640, 360, 'landscape'], // Galaxy S7 turned sideways
    [800, 1280, 'portrait'], // tablet
    [1280, 800, 'landscape'],
    [500, 500, 'portrait'], // square split-screen window
  ])('%i × %i → %s', (width, height, expected) => {
    expect(orientationOf({ width, height })).toBe(expected);
    expect(isLandscape({ width, height })).toBe(expected === 'landscape');
  });
});

describe('every Modal accepts landscape (iOS forces portrait otherwise)', () => {
  expect(MODAL_ORIENTATIONS).toEqual(expect.arrayContaining(['portrait', 'landscape-left', 'landscape-right']));

  const files = execSync('git grep -l "<Modal" -- app src', { cwd: root, encoding: 'utf8' })
    .split('\n')
    .filter((f) => f && /<Modal\b/.test(read(f)));

  it.each(files)('%s', (file) => {
    const src = read(file);
    const modals = src.match(/<Modal\b[^>]*/g) ?? [];
    expect(modals.length).toBeGreaterThan(0);
    for (const m of modals) expect(m).toMatch(/supportedOrientations=\{MODAL_ORIENTATIONS\}/);
  });
});
