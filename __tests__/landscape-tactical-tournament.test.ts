/**
 * 1.3 step 2.5 (docs/plans/1.3.md §0): the tactical board and the tournament
 * planning are not broken in landscape. Their dedicated layouts (horizontal
 * court, slots × courts grid) stay in 1.4 (§2.3 B, C); until then:
 * - board: court on the left at full height, bench + playback + tools on the right;
 * - tournament: phases and tabs share one row, the planning list keeps the height.
 * Portrait is unchanged.
 */
import fs from 'fs';
import path from 'path';
import {
  BOARD,
  NO_BENCH,
  benchTokensPerRow,
  boardLayout,
  isOnBench,
  type BoardInsets,
} from '../src/features/tactical/boardLayout';
import { MIN_COURT_WIDTH } from '../src/features/tactical/courtGeometry';

const read = (p: string) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

const NONE: BoardInsets = { top: 0, bottom: 0, left: 0, right: 0 };
const STATUS_BAR: BoardInsets = { top: 24, bottom: 0, left: 0, right: 0 };
const SIDE_NAV: BoardInsets = { top: 24, bottom: 0, left: 0, right: 48 };

const LANDSCAPE: Array<[string, { width: number; height: number }, BoardInsets]> = [
  ['Galaxy S7 sideways', { width: 640, height: 360 }, STATUS_BAR],
  ['Galaxy S7 sideways, no inset', { width: 640, height: 360 }, NONE],
  ['Galaxy S7 sideways, side navigation bar', { width: 640, height: 360 }, SIDE_NAV],
  ['Pixel sideways', { width: 915, height: 412 }, STATUS_BAR],
  ['small tablet landscape', { width: 1024, height: 600 }, STATUS_BAR],
  ['tablet landscape', { width: 1280, height: 800 }, STATUS_BAR],
];
const PORTRAIT: Array<[string, { width: number; height: number }, BoardInsets]> = [
  ['Galaxy S7', { width: 360, height: 640 }, STATUS_BAR],
  ['Pixel', { width: 412, height: 915 }, STATUS_BAR],
  ['tablet portrait', { width: 800, height: 1280 }, STATUS_BAR],
];

/** The 8 substitutes of a 14-player 6v6 roster, two rows */
const SUBS_PER_TEAM = 8;

describe.each(LANDSCAPE)('tactical board — %s', (_name, window, insets) => {
  describe.each([
    ['6v6 (bench)', true],
    ['4v4 / beach (no bench)', false],
  ])('%s', (_f, hasBench) => {
    const l = boardLayout(window, insets, hasBench);

    it('court on the left, tools on the right', () => {
      expect(l.direction).toBe('row');
      expect(l.sideWidth).toBeGreaterThanOrEqual(BOARD.SIDE_MIN);
    });

    it('the court fits the height between the header and the bottom edge', () => {
      expect(l.court.h + BOARD.COURT_PADDING).toBeLessThanOrEqual(l.bodyHeight);
      const usableW = window.width - insets.left - insets.right;
      expect(l.court.w + BOARD.COURT_PADDING + (l.sideWidth ?? 0)).toBeLessThanOrEqual(usableW);
    });

    it('the court is large enough to place 6 players (at least 120 × 240 dp)', () => {
      expect(l.court.w).toBeGreaterThanOrEqual(120);
      expect(l.court.h).toBeGreaterThanOrEqual(240);
    });

    it('bench, playback and tools fit the side column', () => {
      expect(l.sideHeight).toBeLessThanOrEqual(l.bodyHeight);
    });
  });

  it('the bench keeps 2 rows of 4 substitutes per team', () => {
    const l = boardLayout(window, insets, true);
    expect(2 * benchTokensPerRow(l.sideWidth ?? 0, true)).toBeGreaterThanOrEqual(SUBS_PER_TEAM);
  });

  it('the old stacked layout would not have fitted (what this step fixes)', () => {
    if (window.height > 400) return; // tablets were fine
    const body = window.height - insets.top - insets.bottom - BOARD.HEADER;
    const stackedCourtH = body - (BOARD.BENCH + BOARD.PLAYBACK + BOARD.TOOLBAR) - BOARD.COURT_PADDING;
    expect(stackedCourtH).toBeLessThan(2 * MIN_COURT_WIDTH);
  });
});

describe.each(PORTRAIT)('tactical board — %s (portrait unchanged)', (_name, window, insets) => {
  it('stays stacked: court, bench, playback, tools', () => {
    const l = boardLayout(window, insets, true);
    expect(l.direction).toBe('column');
    expect(l.sideWidth).toBeUndefined();
    expect(l.court.h + l.sideHeight + BOARD.COURT_PADDING).toBeLessThanOrEqual(l.bodyHeight);
  });

  it('the bench keeps 2 rows of 4 substitutes per team', () => {
    expect(2 * benchTokensPerRow(window.width, false)).toBeGreaterThanOrEqual(SUBS_PER_TEAM);
  });
});

describe('dropping a court token on the bench', () => {
  const bench = { x: 340, y: 100, width: 300 };

  it('portrait: below the top of the bench counts, wherever across (as before)', () => {
    expect(isOnBench(5, 500, { ...bench, x: 16, width: 328 }, false)).toBe(true);
    expect(isOnBench(5, 50, { ...bench, x: 16, width: 328 }, false)).toBe(false);
  });

  it('landscape: only inside the bench column — low on the court stays on the court', () => {
    expect(isOnBench(400, 150, bench, true)).toBe(true);
    expect(isOnBench(200, 300, bench, true)).toBe(false);
    expect(isOnBench(400, 50, bench, true)).toBe(false);
  });

  it('before the first measure nothing is on the bench', () => {
    expect(isOnBench(100, 10_000, NO_BENCH, false)).toBe(false);
    expect(isOnBench(100, 10_000, NO_BENCH, true)).toBe(false);
  });
});

describe('TacticalBoard wiring', () => {
  const src = read('src/components/tactical/TacticalBoard.tsx');

  it('lays out from boardLayout and drops with isOnBench', () => {
    expect(src).toMatch(/boardLayout\(\{ width: screenW, height: screenH \}, insets, hasBench\)/);
    expect(src).toMatch(/isOnBench\(absX, absY, benchZoneRef\.current, landscape\)/);
    expect(src).not.toMatch(/benchPageYRef/);
  });

  it('same tree in both orientations: the court is never remounted by a rotation', () => {
    expect(src).toMatch(/<View style=\{\[styles\.body, landscape && styles\.bodyRow\]\}>/);
    expect(src).toMatch(/<View style=\{\[styles\.mainCol,/);
    expect(src).toMatch(/styles\.sideCol,\s*landscape && \[styles\.sideColLandscape, \{ width: layout\.sideWidth \}\]/);
    expect(src).not.toMatch(/landscape \?\s*\(/);
  });

  it('the dragged token stays above the other column', () => {
    expect(src).toMatch(/styles\.mainCol, \{ zIndex: dragSource === 'court' \? 30 : 10 \}/);
    expect(src).toMatch(/\{ zIndex: dragSource === 'bench' \? 30 : 5 \}/);
  });

  it('bench, playback and toolbar sit in the side column, in that order', () => {
    const side = src.slice(src.indexOf('styles.sideCol,'));
    const bench = side.indexOf('{/* Substitutes bench */}');
    const playback = side.indexOf('<PlaybackControls');
    const tools = side.indexOf('<ToolBar');
    expect(bench).toBeGreaterThan(-1);
    expect(playback).toBeGreaterThan(bench);
    expect(tools).toBeGreaterThan(playback);
  });
});

describe('tournament planning in landscape', () => {
  const src = read('app/tournament/[id]/index.tsx');

  it('phases and tabs share one row, so the planning keeps the height', () => {
    expect(src).toMatch(/<View style=\{landscape && styles\.topRow\}>/);
    expect(src).toMatch(/style=\{landscape && styles\.phasesInRow\}/);
    expect(src).toMatch(/\[styles\.tabBar, landscape && styles\.tabBarInRow\]/);
    expect(src).toMatch(/topRow:\s*\{\s*flexDirection:\s*'row'/);
  });

  it('planning, matches and standings scroll at a readable width', () => {
    expect(src).toMatch(/<SectionList[\s\S]*contentContainerStyle=\{styles\.list\}/);
    expect(src).toMatch(/list:\s*\{\s*\.\.\.readableWidth/);
  });

  it('schedule settings scroll, the Apply button stays at the bottom', () => {
    const schedule = read('app/tournament/[id]/schedule.tsx');
    expect(schedule).toMatch(/<ScrollView contentContainerStyle=\{styles\.scroll\}>[\s\S]*<\/ScrollView>\s*<View style=\{styles\.footer\}>/);
  });
});
