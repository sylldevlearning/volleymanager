/**
 * Size of the timeout card and its countdown for the current window: 300 dp and
 * 72 on most phones, narrower and smaller on small or short screens.
 */
import { isLandscape } from '../../hooks/useOrientation';
import { sidePanelWidth } from '../../features/match/landscapeLayout';

const CARD_WIDTH = 300;
const CARD_MARGIN = 32;
const TIMER_FONT = 72;
const REFERENCE_WIDTH = 360;
const REFERENCE_HEIGHT = 640;

export interface TimeoutSheetLayout {
  cardWidth: number;
  timerFontSize: number;
  timerLineHeight: number;
}

/** Landscape: the card becomes the side panel; the countdown follows the height */
const LANDSCAPE_REFERENCE_HEIGHT = 480;

export function timeoutSheetLayout(window: { width: number; height: number }): TimeoutSheetLayout {
  if (isLandscape(window)) {
    const scale = Math.min(1, window.height / LANDSCAPE_REFERENCE_HEIGHT);
    const timerFontSize = Math.round(TIMER_FONT * scale);
    return { cardWidth: sidePanelWidth(window), timerFontSize, timerLineHeight: Math.round(timerFontSize * 1.11) };
  }
  const cardWidth = Math.min(CARD_WIDTH, window.width - 2 * CARD_MARGIN);
  const scale = Math.min(1, window.width / REFERENCE_WIDTH, window.height / REFERENCE_HEIGHT);
  const timerFontSize = Math.round(TIMER_FONT * scale);
  return { cardWidth, timerFontSize, timerLineHeight: Math.round(timerFontSize * 1.11) };
}
