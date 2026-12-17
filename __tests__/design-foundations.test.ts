/**
 * 1.3 step 1b: design foundations (docs/plans/1.3.md §1.4).
 *
 * - Text uses a 6-size scale, 11 pt minimum (`font` in src/theme/typography.ts).
 * - Paddings, margins, gaps and corner radii use the `spacing` / `radius` tokens.
 *
 * Kept out on purpose (listed below with the reason):
 * - single-letter badges drawn inside 12–14 px circles ("L", "C", "×"):
 *   11 pt does not fit in them, they are icons rather than text;
 * - the big final score figure of the match summary (a number display);
 * - the exported tournament document (paper, printed size).
 */
import fs from 'fs';
import path from 'path';
import { font, MIN_FONT_SIZE } from '../src/theme/typography';
import { radius, spacing } from '../src/theme/tokens';

const root = path.join(__dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? files(p) : /\.tsx$/.test(e.name) ? [p] : [];
  });
}
const rel = (f: string) => path.relative(root, f).replace(/\\/g, '/');
const PAPER = 'src/components/tournament/ExportView.tsx';
const uiFiles = () =>
  [...files(path.join(root, 'app')), ...files(path.join(root, 'src/components'))]
    .map(rel)
    .filter((f) => f !== PAPER && f !== 'app/+html.tsx');

function lines(f: string) {
  return read(f).split('\n').map((line, i) => ({ f, n: i + 1, line }));
}

describe('type scale', () => {
  it('six sizes, smallest 11 pt, ascending', () => {
    const sizes = Object.values(font);
    expect(sizes).toHaveLength(6);
    expect(MIN_FONT_SIZE).toBe(11);
    expect(Math.min(...sizes)).toBe(11);
    expect([...sizes].sort((a, b) => a - b)).toEqual(sizes);
  });

  // file → text that must appear on the line kept out of the scale
  const KEPT_OUT: Array<[string, RegExp]> = [
    ['src/components/court/FullCourt.tsx', /fontSize=\{7\}.*>[LC]</],
    ['src/components/court/IndoorCourt.tsx', /fontSize=\{8\}.*>[LC]?</],
    ['src/components/scoring/SubstitutionSheet.tsx', /liberoBadgeText: \{ fontSize: 8, \/\/ glyph badge/],
    ['src/components/tactical/PlayerToken.tsx', /fontSize: 10, \/\/ glyph badge/],
    ['src/components/tactical/PlayerEditSheet.tsx', /fontSize: 8, \/\/ glyph badge/],
    ['app/match/[id]/summary.tsx', /fontSize: 52,.*\/\/ score figure/],
  ];

  it('no font size written by hand in screens and components (except the badges and figures listed)', () => {
    const LITERAL = /fontSize(: *|=\{ *)\d/;
    const offenders = uiFiles()
      .flatMap(lines)
      .filter(({ line }) => LITERAL.test(line))
      .filter(({ f, line }) => !KEPT_OUT.some(([file, re]) => file === f && re.test(line)))
      .map(({ f, n, line }) => `${f}:${n}: ${line.trim()}`);
    expect(offenders).toEqual([]);
  });

  it('the badges kept out are still where the list says', () => {
    for (const [file, re] of KEPT_OUT) expect(read(file)).toMatch(re);
  });

  it('a line height is never smaller than its font size', () => {
    const offenders = uiFiles()
      .flatMap(lines)
      .map(({ f, n, line }) => {
        const size = line.match(/fontSize: font\.(\w+)/)?.[1];
        const lh = line.match(/lineHeight: (\d+)/)?.[1];
        return size && lh && Number(lh) < font[size as keyof typeof font] ? `${f}:${n}` : null;
      })
      .filter(Boolean);
    expect(offenders).toEqual([]);
  });
});

describe('spacing and radius tokens', () => {
  it('spacing: 4 pt grid plus a 2 pt half step', () => {
    for (const v of Object.values(spacing)) expect(v === 2 || v % 4 === 0).toBe(true);
    expect(spacing.half).toBe(2);
  });

  it('radius: 4 → 24 plus full', () => {
    expect(radius).toMatchObject({ 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, full: 9999 });
  });

  it('no padding, margin, gap or corner radius written by hand (0 and negative offsets allowed)', () => {
    const LITERAL = /\b(padding|margin|gap|rowGap|columnGap|borderRadius|border(Top|Bottom)(Left|Right)Radius)(Top|Bottom|Left|Right|Horizontal|Vertical|Start|End)?: *[1-9]\d*(?![\d.])/;
    const offenders = uiFiles()
      .flatMap(lines)
      .filter(({ line }) => LITERAL.test(line))
      .map(({ f, n, line }) => `${f}:${n}: ${line.trim()}`);
    expect(offenders).toEqual([]);
  });
});
