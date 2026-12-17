/**
 * 1.3 step 2.5 (docs/plans/1.3.md §0): the tactical board is not broken in
 * landscape. Its dedicated landscape layout (horizontal court, drawings rotated)
 * stays in 1.4. Until then, in landscape the court keeps the full height on the
 * left and the bench, playback and tools go into a column on the right; with
 * the portrait stack a 360 dp phone left the court under 100 dp high.
 *
 * Portrait is unchanged: court, bench, playback and tools stacked.
 */
import { orientationOf, type WindowSize } from '../../hooks/useOrientation';
import { sideColumnWidth } from '../layout/landscapeScreens';
import { fitCourt } from './courtGeometry';

export const BOARD = {
  HEADER: 48,
  /** Label + two rows of substitute tokens */
  BENCH: 96,
  /** Step / back / forward buttons */
  PLAYBACK: 56,
  /** One row of tools (48 dp buttons + 8 dp padding above and below) */
  TOOLBAR: 64,
  /** Court container padding (8 dp each side) */
  COURT_PADDING: 16,
  /**
   * Narrowest side column in landscape: 4 substitutes per row and per team, so
   * the 8 substitutes of a 14-player roster fit the two rows of the bench.
   */
  SIDE_MIN: 300,
  /** Bench side margin in landscape (16 dp in portrait) */
  BENCH_MARGIN_LANDSCAPE: 8,
  BENCH_MARGIN: 16,
  BENCH_TOKEN: 30,
  BENCH_GAP: 4,
  /** benchHalf horizontal padding (4 dp each side) */
  BENCH_HALF_PADDING: 8,
} as const;

/** Substitutes per row in one team's half of the bench */
export function benchTokensPerRow(benchWidth: number, landscape: boolean): number {
  const margin = landscape ? BOARD.BENCH_MARGIN_LANDSCAPE : BOARD.BENCH_MARGIN;
  const half = (benchWidth - 2 * margin - 1) / 2 - BOARD.BENCH_HALF_PADDING;
  return Math.floor((half + BOARD.BENCH_GAP) / (BOARD.BENCH_TOKEN + BOARD.BENCH_GAP));
}

export interface BoardInsets {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface BoardLayout {
  direction: 'row' | 'column';
  /** Width of the bench / tools column in landscape */
  sideWidth?: number;
  /** Court size the layout leaves room for */
  court: { w: number; h: number };
  /** Height the side column needs (landscape) */
  sideHeight: number;
  /** Height between the header and the bottom edge */
  bodyHeight: number;
}

export function boardLayout(window: WindowSize, insets: BoardInsets, hasBench: boolean): BoardLayout {
  const bodyHeight = window.height - insets.top - insets.bottom - BOARD.HEADER;
  const width = window.width - insets.left - insets.right;
  const sideHeight = (hasBench ? BOARD.BENCH : 0) + BOARD.PLAYBACK + BOARD.TOOLBAR;
  if (orientationOf(window) === 'landscape') {
    const sideWidth = Math.max(BOARD.SIDE_MIN, sideColumnWidth(width));
    return {
      direction: 'row',
      sideWidth,
      court: fitCourt(width - sideWidth - BOARD.COURT_PADDING, bodyHeight - BOARD.COURT_PADDING),
      sideHeight,
      bodyHeight,
    };
  }
  return {
    direction: 'column',
    court: fitCourt(width - BOARD.COURT_PADDING, bodyHeight - sideHeight - BOARD.COURT_PADDING),
    sideHeight,
    bodyHeight,
  };
}

/** Where the bench is on screen, measured at each drag start */
export interface BenchZone {
  x: number;
  y: number;
  width: number;
}

/** Portrait: the bench spans the width under the court, only its top counts (as before) */
export const NO_BENCH: BenchZone = { x: -Infinity, y: Infinity, width: Infinity };

/**
 * Is a token dropped at (absX, absY) on the bench? Below its top edge and, in
 * landscape where the bench sits in the right column, within its width: a
 * token dropped low on the court must not go to the bench.
 */
export function isOnBench(absX: number, absY: number, zone: BenchZone, checkWidth: boolean): boolean {
  if (absY < zone.y) return false;
  if (!checkWidth) return true;
  return absX >= zone.x && absX <= zone.x + zone.width;
}
