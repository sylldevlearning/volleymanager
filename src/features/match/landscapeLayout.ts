/**
 * Landscape layout of the match screens (quick match + arbitrage), docs/plans/1.3.md §2.3 A:
 * each team on its own side, the court (or the "who scored" strip) in the centre
 * over the whole height, sheets as a side panel.
 *
 * It must fit a phone turned sideways — Galaxy S7, 640 × 360 dp, about 336 dp
 * once the status bar is taken — as well as a tablet. The row heights below are
 * the ones the screens give their rows (`LANDSCAPE.*` in their styles), so the
 * sums checked by the tests are the real ones.
 */
import { fitScoreButton, type ScoreButtonFit } from './scoreLayout';

export const LANDSCAPE = {
  /** Share of the width given to each team column */
  TEAM_RATIO: 0.26,
  TEAM_MIN: 150,
  TEAM_MAX: 300,
  /** Padding around and between the three columns */
  GUTTER: 8,
  /** Set tabs row at the top of the centre column */
  SETS_ROW: 40,
  /** Sets score + serve (+ change-ends button on the arbitrage screen) */
  CENTRE_HEADER: 40,
  /** Bottom action bar (Menu / Undo / … / End) including its bottom padding */
  ACTIONS: 60,
  /** One row of team buttons under the score square */
  CONTROL_ROW: 40,
  /** Gap between two rows of team buttons */
  CONTROL_GAP: 6,
  /** The court keeps the portrait proportions (height ≈ 0.62 × width) */
  COURT_RATIO: 0.62,
  /** Three rows of 40 dp player circles + the court padding */
  COURT_MIN_HEIGHT: 140,
} as const;

/** Sheets open as a panel on the right: 480 dp at most, 60 % of a phone's width */
export const SIDE_PANEL_MAX = 480;
export const SIDE_PANEL_RATIO = 0.6;

export function sidePanelWidth(window: { width: number }): number {
  return Math.min(SIDE_PANEL_MAX, Math.round(window.width * SIDE_PANEL_RATIO));
}

export interface Insets {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

const NO_INSETS: Insets = { top: 0, bottom: 0, left: 0, right: 0 };

export interface MatchLandscapeLayout {
  /** Width of each team column */
  teamWidth: number;
  centreWidth: number;
  /** Height left by the safe area */
  usableHeight: number;
  /** Column the score square fits in (ScoreButton measures the same box) */
  scoreColumn: { width: number; height: number };
  score: ScoreButtonFit;
  /** Court drawn in the centre column */
  court: { width: number; height: number };
}

/**
 * @param controlRows rows of team buttons under the score square: 1 on the
 *   quick match (timeouts + substitutions), 2 on the arbitrage screen.
 */
export function matchLandscapeLayout(
  window: { width: number; height: number },
  insets: Insets = NO_INSETS,
  controlRows = 1,
): MatchLandscapeLayout {
  const L = LANDSCAPE;
  const usableWidth = window.width - insets.left - insets.right;
  const usableHeight = window.height - insets.top - insets.bottom;

  const teamWidth = Math.max(L.TEAM_MIN, Math.min(L.TEAM_MAX, Math.round(usableWidth * L.TEAM_RATIO)));
  const centreWidth = usableWidth - 2 * teamWidth - 4 * L.GUTTER;

  const controls = controlRows * L.CONTROL_ROW + Math.max(0, controlRows - 1) * L.CONTROL_GAP;
  const scoreColumn = {
    width: teamWidth,
    height: usableHeight - controls - 3 * L.GUTTER,
  };

  const courtBox = {
    width: centreWidth,
    height: usableHeight - L.SETS_ROW - L.CENTRE_HEADER - L.ACTIONS - 2 * L.GUTTER,
  };
  const court = fitCourt(courtBox);

  return {
    teamWidth,
    centreWidth,
    usableHeight,
    scoreColumn,
    score: fitScoreButton(scoreColumn),
    court,
  };
}

/** Court for the box the centre column leaves it: full width, portrait proportions at most */
export function fitCourt(box: { width: number; height: number }): { width: number; height: number } {
  const width = Math.floor(box.width);
  return { width, height: Math.floor(Math.min(box.height, width * LANDSCAPE.COURT_RATIO)) };
}
