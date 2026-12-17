/**
 * 1.3 step 2.4 (docs/plans/1.3.md §2.3 bis): screens other than the match screens
 * stay usable in landscape, down to a phone turned sideways (640 × 360 dp).
 * No redesign: scrolling where the height runs out, content centred at a
 * readable width, and a side column where a screen would otherwise squeeze its
 * main area to nothing (export preview, onboarding slide).
 *
 * Pure functions so the room can be checked in tests without rendering.
 */
import { orientationOf, type WindowSize } from '../../hooks/useOrientation';

/** Side column of a two-column landscape screen (export settings, lineup team) */
export const SIDE_COLUMN = { MIN: 260, MAX: 360, SHARE: 0.4 } as const;

export function sideColumnWidth(width: number): number {
  return Math.round(Math.min(SIDE_COLUMN.MAX, Math.max(SIDE_COLUMN.MIN, width * SIDE_COLUMN.SHARE)));
}

/** Export screen: settings beside the preview in landscape, preview below in portrait */
export interface ExportLayout {
  direction: 'row' | 'column';
  /** Width of the settings column in landscape, undefined in portrait (full width) */
  sideWidth?: number;
}

export function exportLayout(window: WindowSize): ExportLayout {
  return orientationOf(window) === 'landscape'
    ? { direction: 'row', sideWidth: sideColumnWidth(window.width) }
    : { direction: 'column' };
}

/**
 * Onboarding slide. Portrait: icon above the text (unchanged). Landscape: icon
 * beside the text with a smaller circle, so the slide fits the height left
 * between the Skip bar and the footer.
 */
export const ONBOARDING = {
  CIRCLE: 120,
  CIRCLE_COMPACT: 88,
  /** Skip button bar */
  TOP_BAR: 8 + 40,
  /** Dots 8 + gap 20 + large button 56 + bottom padding 24 */
  FOOTER: 8 + 20 + 56 + 24,
  /** Footer in landscape: dots beside the button, smaller bottom padding */
  FOOTER_COMPACT: 56 + 12,
  /** Title (28 pt, two lines at most) */
  TITLE: 2 * 34,
  /** Body (17 pt / 24, four lines at most) */
  BODY: 4 * 24,
  GAP: 20,
  GAP_COMPACT: 12,
} as const;

export interface OnboardingLayout {
  direction: 'row' | 'column';
  circle: number;
  gap: number;
  footer: number;
  /** Height the slide content needs */
  contentHeight: number;
}

export function onboardingLayout(window: WindowSize): OnboardingLayout {
  if (orientationOf(window) === 'landscape') {
    const text = ONBOARDING.TITLE + ONBOARDING.GAP_COMPACT + ONBOARDING.BODY;
    return {
      direction: 'row',
      circle: ONBOARDING.CIRCLE_COMPACT,
      gap: ONBOARDING.GAP,
      footer: ONBOARDING.FOOTER_COMPACT,
      contentHeight: Math.max(ONBOARDING.CIRCLE_COMPACT, text),
    };
  }
  return {
    direction: 'column',
    circle: ONBOARDING.CIRCLE,
    gap: ONBOARDING.GAP,
    footer: ONBOARDING.FOOTER,
    contentHeight: ONBOARDING.CIRCLE + 12 + 2 * ONBOARDING.GAP + ONBOARDING.TITLE + ONBOARDING.BODY,
  };
}

/** Room left for the slide between the Skip bar and the footer */
export function onboardingSlideRoom(window: WindowSize, insetTop: number, insetBottom: number): number {
  const l = onboardingLayout(window);
  return window.height - insetTop - insetBottom - ONBOARDING.TOP_BAR - l.footer;
}

/**
 * Home header (ball, title, subtitle). Landscape: less padding above and below,
 * so the first action (Quick match) shows without scrolling on a 360 dp phone.
 */
export const HOME_HEADER = { PADDING: 32, PADDING_COMPACT: 12 } as const;

export function homeHeaderPadding(window: WindowSize): number {
  return orientationOf(window) === 'landscape' ? HOME_HEADER.PADDING_COMPACT : HOME_HEADER.PADDING;
}
