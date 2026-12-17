export const palette = {
  // Backgrounds — dark navy
  background: '#0D1117',
  backgroundSurface: '#161B22',
  backgroundElevated: '#21262D',
  backgroundHover: '#30363D',

  // Accents
  accentPrimary: '#E63946',
  accentSecondary: '#1D4ED8',
  accentPrimaryMuted: 'rgba(230, 57, 70, 0.12)',
  // Stats charts: attack points (fixed, does not follow the main colour)
  statAttack: '#E63946',

  // Text
  textPrimary: '#F0F6FC',
  textSecondary: '#8B949E',
  textMuted: '#484F58',

  // Semantic
  success: '#2EA043',
  warning: '#F59E0B',
  error: '#F85149',
  info: '#58A6FF',
  libero: '#FBBF24',

  // Scoring teams
  teamHome: '#1D4ED8',
  teamAway: '#E63946',

  // Fixed neutrals: text on team / jersey colours, QR codes, exported paper
  white: '#FFFFFF',
  black: '#000000',
  /** Dark text on bright fixed colours (tournament level headers) */
  ink: '#0D1117',

  // Light mode
  lightBackground: '#FFFFFF',
  lightSurface: '#F6F8FA',
  lightElevated: '#EAEEF2',
  lightText: '#1F2328',
  lightTextSecondary: '#656D76',
  lightBorder: '#D0D7DE',
} as const;

/** Jersey colours offered when creating a team (data: identical in both modes) */
export const jerseyColors = [
  '#1D4ED8', '#E63946', '#2EA043', '#F59E0B',
  '#8B5CF6', '#EC4899', '#06B6D4', '#F97316',
] as const;

/** 4 pt grid; `half` (2) only for hairline gaps between stacked labels */
export const spacing = {
  0: 0,
  half: 2,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
  20: 80,
} as const;

export const radius = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  full: 9999,
} as const;

/**
 * Lists, forms and settings stop at a readable width on tablets (docs/plans/1.3.md
 * §1.4 n°7): full width on phones, 720 dp centred on larger screens.
 */
export const CONTENT_MAX_WIDTH = 720;
export const readableWidth = { width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' } as const;

/**
 * Safe-area edges of a screen under a navigation header (docs/plans/1.3.md §2.3 bis).
 * The header covers the top; left and right matter once the phone is turned
 * sideways (3-button navigation bar or camera cut-out on one side).
 */
export const SCREEN_EDGES = ['bottom', 'left', 'right'] as const;
/** Same, for immersive screens without a navigation header */
export const SCREEN_EDGES_IMMERSIVE = ['top', 'bottom', 'left', 'right'] as const;
