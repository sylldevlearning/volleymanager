/**
 * 1.3 step 1a: light mode cleanup (docs/plans/1.3.md §1.4 n°4).
 *
 * - Screens (app/) write no colour by hand: fixed colours come from `palette`
 *   (named), colours that follow the mode come from the theme.
 * - Libero yellow and tournament gold follow the mode, so they stay readable
 *   on white.
 */
import fs from 'fs';
import path from 'path';
import { THEMES, contrastRatio } from '../src/theme/colors';
import { jerseyColors, palette } from '../src/theme/tokens';

const root = path.join(__dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? files(p) : /\.tsx?$/.test(e.name) ? [p] : [];
  });
}
const rel = (f: string) => path.relative(root, f).replace(/\\/g, '/');

describe.each(['dark', 'light'] as const)('%s mode', (scheme) => {
  const c = THEMES[scheme];

  it('libero yellow is readable as text on the background and on surfaces (4.5:1)', () => {
    for (const bg of [c.background, c.backgroundSurface]) {
      expect(contrastRatio(c.libero, bg)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('tournament gold is visible as a dot, border or icon (3:1)', () => {
    for (const bg of [c.background, c.backgroundSurface]) {
      expect(contrastRatio(c.gold, bg)).toBeGreaterThanOrEqual(3);
    }
  });

  it('text on blue buttons: at least 4.5:1', () => {
    expect(contrastRatio(c.onSecondaryFill, c.secondaryFill)).toBeGreaterThanOrEqual(4.5);
  });

  it('libero and gold are 6-digit hex (screens append an alpha suffix)', () => {
    expect(c.libero).toMatch(/^#[0-9A-F]{6}$/i);
    expect(c.gold).toMatch(/^#[0-9A-F]{6}$/i);
  });
});

it('dark mode keeps the libero yellow of the 1.2 releases', () => {
  expect(THEMES.dark.libero).toBe(palette.libero);
});

it('no colour written by hand in the screens (app/)', () => {
  const HEX = /['"]#[0-9A-Fa-f]{3,8}['"]/;
  const offenders = files(path.join(root, 'app'))
    .map(rel)
    .filter((f) => f !== 'app/+html.tsx') // web document shell, not a screen
    .flatMap((f) => read(f).split('\n').map((line, i) => ({ f, i: i + 1, line })))
    .filter(({ line }) => HEX.test(line))
    .map(({ f, i, line }) => `${f}:${i}: ${line.trim()}`);
  expect(offenders).toEqual([]);
});

it('jersey colours are one shared list', () => {
  expect(jerseyColors.length).toBeGreaterThanOrEqual(8);
  expect(read('app/team/new.tsx')).toContain('jerseyColors');
});

it('libero yellow follows the mode outside the tactical board (fixed green court)', () => {
  const offenders = [...files(path.join(root, 'app')), ...files(path.join(root, 'src'))]
    .map(rel)
    .filter((f) => !f.startsWith('src/theme/') && !f.startsWith('src/components/tactical/'))
    .filter((f) => /palette\.libero\b/.test(read(f)));
  expect(offenders).toEqual([]);
});
