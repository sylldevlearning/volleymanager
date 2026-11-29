/**
 * Type scale of the app (docs/plans/1.3.md §1.4): six sizes, 11 pt minimum.
 *
 * - display  28 — screen hero titles (onboarding, about)
 * - title    20 — screen titles, set score
 * - headline 17 — card titles, important values
 * - body     15 — main text, buttons
 * - label    13 — secondary text, chips, form labels
 * - caption  11 — meta, section headers in capitals, badges with text
 *
 * Score digits and timers are sized from the space they get (useResponsive,
 * fitScoreButton, timeoutSheetLayout), not from this scale.
 */
export const font = {
  caption: 11,
  label: 13,
  body: 15,
  headline: 17,
  title: 20,
  display: 28,
} as const;

export type FontToken = keyof typeof font;

export const MIN_FONT_SIZE = font.caption;
