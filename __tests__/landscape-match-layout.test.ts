/**
 * 1.3 step 2.2 (docs/plans/1.3.md §2.3 A): match screens in landscape — each team
 * on its side, court / attribution in the centre, sheets as a side panel. Must
 * fit a phone turned sideways (Galaxy S7, 640 × 360 dp) as well as a tablet.
 * Portrait is unchanged (small-screen-scoring, layout-adaptive… still apply).
 */
import fs from 'fs';
import path from 'path';
import {
  LANDSCAPE,
  SIDE_PANEL_MAX,
  fitCourt,
  matchLandscapeLayout,
  sidePanelWidth,
  type Insets,
} from '../src/features/match/landscapeLayout';
import { SCORE_BUTTON_MIN, scoreButtonOverhead } from '../src/features/match/scoreLayout';
import { timeoutSheetLayout } from '../src/components/scoring/timeoutSheetLayout';

const read = (p: string) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

const NONE: Insets = { top: 0, bottom: 0, left: 0, right: 0 };
const STATUS_BAR: Insets = { top: 24, bottom: 0, left: 0, right: 0 };
/** Navigation bar on the side once turned (3-button phones) */
const SIDE_NAV: Insets = { top: 24, bottom: 0, left: 0, right: 48 };

/** Width of the compact set tabs (SetTracker: 5 × 44 + 4 gaps of 4 + 2 × 8 padding) */
const SET_TABS_COMPACT = 5 * 44 + 4 * 4 + 2 * 8;
/** The 4 bottom actions (Menu / Undo / Tactical|Recap / End), 8 dp gaps */
const ACTION_MIN_WIDTH = 56;

const WINDOWS: Array<[string, { width: number; height: number }, Insets]> = [
  ['Galaxy S7 sideways', { width: 640, height: 360 }, STATUS_BAR],
  ['Galaxy S7 sideways, no inset', { width: 640, height: 360 }, NONE],
  ['Galaxy S7 sideways, side navigation bar', { width: 640, height: 360 }, SIDE_NAV],
  ['Pixel sideways', { width: 915, height: 412 }, STATUS_BAR],
  ['tablet landscape', { width: 1280, height: 800 }, STATUS_BAR],
  ['small tablet landscape', { width: 1024, height: 600 }, STATUS_BAR],
];

describe.each(WINDOWS)('%s', (_name, window, insets) => {
  describe.each([
    ['quick match', 1],
    ['arbitrage', 2],
  ])('%s', (_screen, controlRows) => {
    const l = matchLandscapeLayout(window, insets, controlRows);

    it('three columns fit the width', () => {
      const usable = window.width - insets.left - insets.right;
      expect(2 * l.teamWidth + l.centreWidth + 4 * LANDSCAPE.GUTTER).toBe(usable);
      expect(l.teamWidth).toBeGreaterThanOrEqual(LANDSCAPE.TEAM_MIN);
    });

    it('score square, name and +1 / −1 fit the team column above its buttons', () => {
      const { size, compact } = l.score;
      expect(size).toBeGreaterThanOrEqual(SCORE_BUTTON_MIN);
      expect(size).toBeLessThanOrEqual(l.scoreColumn.width);
      expect(size + scoreButtonOverhead(compact)).toBeLessThanOrEqual(l.scoreColumn.height);
      const controls = controlRows * LANDSCAPE.CONTROL_ROW + (controlRows - 1) * LANDSCAPE.CONTROL_GAP;
      expect(l.scoreColumn.height + controls + 3 * LANDSCAPE.GUTTER).toBe(l.usableHeight);
    });

    it('the set tabs and the 4 actions fit the centre', () => {
      expect(l.centreWidth).toBeGreaterThanOrEqual(SET_TABS_COMPACT);
      expect((l.centreWidth - 3 * 8) / 4).toBeGreaterThanOrEqual(ACTION_MIN_WIDTH);
    });

    it('the court keeps room for 3 rows of players over the centre height', () => {
      expect(l.court.height).toBeGreaterThanOrEqual(LANDSCAPE.COURT_MIN_HEIGHT);
      expect(l.court.width).toBeLessThanOrEqual(l.centreWidth);
      expect(LANDSCAPE.SETS_ROW + LANDSCAPE.CENTRE_HEADER + l.court.height + LANDSCAPE.ACTIONS + 2 * LANDSCAPE.GUTTER)
        .toBeLessThanOrEqual(l.usableHeight);
    });
  });

  it('sheets open as a side panel that leaves the score visible', () => {
    const panel = sidePanelWidth(window);
    expect(panel).toBeLessThanOrEqual(SIDE_PANEL_MAX);
    expect(window.width - panel).toBeGreaterThanOrEqual(LANDSCAPE.TEAM_MIN);
    expect(panel).toBeGreaterThanOrEqual(320); // the substitution lists stay usable
  });

  it('timeout panel: countdown sized on the height', () => {
    const t = timeoutSheetLayout(window);
    expect(t.cardWidth).toBe(sidePanelWidth(window));
    expect(t.timerLineHeight).toBeLessThanOrEqual(window.height / 4);
    expect(t.timerFontSize).toBeGreaterThanOrEqual(48);
  });
});

it('court: the centre box sets it, proportions kept', () => {
  expect(fitCourt({ width: 276, height: 400 })).toEqual({ width: 276, height: 171 });
  expect(fitCourt({ width: 276, height: 150 })).toEqual({ width: 276, height: 150 });
});

it('portrait windows never get the side panel or the landscape timeout card', () => {
  expect(timeoutSheetLayout({ width: 412, height: 915 })).toEqual({ cardWidth: 300, timerFontSize: 72, timerLineHeight: 80 });
});

describe.each([
  ['app/match/[id]/referee.tsx', 1, 'referee-landscape'],
  ['app/match/[id]/arbitrage.tsx', 2, 'arbitrage-landscape'],
])('%s', (file, rows, testID) => {
  const src = read(file);
  const land = src.slice(src.indexOf(`testID="${testID}"`), src.indexOf('      ) : (\n        <>'));

  it('chooses the layout from the window (width > height), not from the device', () => {
    expect(src).toMatch(/isLandscape\(/);
    expect(src).toContain(`matchLandscapeLayout(`);
    expect(src).toMatch(new RegExp(`useSafeAreaInsets\\(\\), ${rows}\\)`));
    expect(src).not.toMatch(/isTablet/);
  });

  it('landscape: each team column holds its score then its own buttons', () => {
    expect(land).toMatch(/styles\.landTeam[\s\S]*styles\.landScore[\s\S]*styles\.landCentre[\s\S]*styles\.landTeam[\s\S]*styles\.landScore/);
    expect(land).toMatch(/\{setTracker\}/);
    expect(land).toMatch(/actionsBar\}/);
  });

  it('the score squares fit their column (measured) in landscape', () => {
    expect(src).toMatch(/<ScoreButton\s+fitColumn/);
  });

  it('rows use the heights the layout budget counts', () => {
    for (const k of ['SETS_ROW', 'CENTRE_HEADER', 'ACTIONS', 'CONTROL_ROW', 'GUTTER']) {
      expect(src).toContain(`LANDSCAPE.${k}`);
    }
  });

  it('set tabs are compact in the narrow centre column', () => {
    expect(src).toMatch(/<SetTracker[^>]*compact=\{landscape\}/);
  });
});

it('quick match: serve, set-end banner and attribution scroll in the centre if the height runs out', () => {
  const src = read('app/match/[id]/referee.tsx');
  expect(src).toMatch(/<ScrollView style=\{styles\.landMiddle\}[^>]*>\s*\{serviceRow\}\s*\{setEndBanner\}\s*\{attributionStrip\}/);
});

it('arbitrage: the court is measured in the centre and fitted to it', () => {
  const src = read('app/match/[id]/arbitrage.tsx');
  expect(src).toMatch(/<View style=\{styles\.landCourt\} onLayout=\{handleCourtLayout\}>\{fullCourt\}<\/View>/);
  expect(src).toMatch(/fitCourt\(courtBox\)/);
});

it.each([
  'src/components/scoring/SubstitutionSheet.tsx',
  'src/components/arbitrage/SanctionSheet.tsx',
  'src/components/arbitrage/SubstitutionRecapSheet.tsx',
])('%s opens as a side panel in landscape', (file) => {
  expect(read(file)).toMatch(/<SheetFrame\b/);
});
