/**
 * 1.3 step 1c — n°5 scoring screens (docs/plans/1.3.md §1.4):
 * readable action labels, "SETS" translated, lighter secondary info.
 * The Galaxy S7 fits stay covered by small-screen-scoring.test.ts.
 */
import fs from 'fs';
import path from 'path';
import { LANGUAGES } from '../src/i18n/languages';
import { font, MIN_FONT_SIZE } from '../src/theme/typography';

const root = path.join(__dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');
const SCREENS = ['app/match/[id]/referee.tsx', 'app/match/[id]/arbitrage.tsx'];

const styleOf = (src: string, name: string) => src.match(new RegExp(`\\n  ${name}: \\{([^{}]*)\\}`))?.[1] ?? '';

describe.each(SCREENS)('%s', (file) => {
  const src = read(file);

  it('"SETS" comes from the translations, in capitals by style', () => {
    expect(src).not.toMatch(/>SETS</);
    expect(src).toMatch(/style=\{styles\.setLabel\}[^>]*>\{t\('match\.sets'\)\}/);
    expect(styleOf(src, 'setLabel')).toMatch(/textTransform: 'uppercase'/);
  });

  it('button labels are 13 pt and never shrink under 11 pt', () => {
    for (const name of ['actionText', 'subBtnText', 'sanctionBtnText', 'timeoutBtnText']) {
      const style = styleOf(src, name);
      if (style) expect(style).toMatch(/fontSize: font\.label/);
    }
    expect(styleOf(src, 'actionText')).toMatch(/fontSize: font\.label/);
    const scales = [...src.matchAll(/minimumFontScale=\{([\d.]+)\}/g)].map((m) => Number(m[1]));
    expect(scales.length).toBeGreaterThan(0);
    for (const scale of scales) expect(font.label * scale).toBeGreaterThanOrEqual(MIN_FONT_SIZE);
  });

  it('team short names next to timeouts / substitutions are semi-bold, not bold', () => {
    for (const name of ['timeoutLabel', 'subLabel']) {
      const style = styleOf(src, name);
      if (style) expect(style).toMatch(/Inter_600SemiBold/);
    }
  });
});

it('"Sets" is translated in every language', () => {
  for (const { code } of LANGUAGES) {
    const dict = JSON.parse(read(`src/i18n/${code}.json`));
    expect(typeof dict.match.sets).toBe('string');
    expect(dict.match.sets.length).toBeGreaterThan(0);
  }
});
