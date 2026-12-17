/**
 * 1.3 step 2.4 (docs/plans/1.3.md §2.3 bis): every screen other than the match
 * screens is usable in landscape, down to a phone turned sideways (640 × 360 dp):
 * scrolling where the height runs out, content centred at a readable width,
 * text fields kept above the keyboard, side insets respected.
 * Portrait is unchanged (layout-adaptive, responsive, i18n-layout… still apply).
 */
import fs from 'fs';
import path from 'path';
import {
  HOME_HEADER,
  ONBOARDING,
  SIDE_COLUMN,
  exportLayout,
  homeHeaderPadding,
  onboardingLayout,
  onboardingSlideRoom,
  sideColumnWidth,
} from '../src/features/layout/landscapeScreens';
import { SCREEN_EDGES, SCREEN_EDGES_IMMERSIVE, CONTENT_MAX_WIDTH } from '../src/theme/tokens';
import { KEYBOARD_BEHAVIOR } from '../src/components/ui/KeyboardAvoider';

const ROOT = path.join(__dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8');

function walk(dir: string): string[] {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) return walk(rel);
    return /\.tsx?$/.test(e.name) ? [rel] : [];
  });
}

const SCREENS = walk('app').filter((f) => !/\/(_layout|\+html|\+not-found)\.tsx$/.test(f));
/** Match screens have their own landscape layout (step 2.2, landscape-match-layout) */
const MATCH_SCREENS = ['app/match/[id]/referee.tsx', 'app/match/[id]/arbitrage.tsx'];
/** Full-screen camera: nothing to scroll */
const CAMERA_SCREENS = ['app/scan.tsx'];

const LANDSCAPE_WINDOWS: Array<[string, { width: number; height: number }]> = [
  ['Galaxy S7 sideways', { width: 640, height: 360 }],
  ['Pixel sideways', { width: 915, height: 412 }],
  ['small tablet landscape', { width: 1024, height: 600 }],
  ['tablet landscape', { width: 1280, height: 800 }],
];
const PORTRAIT_WINDOWS: Array<[string, { width: number; height: number }]> = [
  ['Galaxy S7', { width: 360, height: 640 }],
  ['Pixel', { width: 412, height: 915 }],
  ['tablet portrait', { width: 800, height: 1280 }],
];

describe('scrolling and readable width', () => {
  it.each(SCREENS.filter((f) => !MATCH_SCREENS.includes(f) && !CAMERA_SCREENS.includes(f)))(
    '%s scrolls when the height runs out',
    (file) => {
      expect(read(file)).toMatch(/<(ScrollView|FlatList|SectionList)\b/);
    },
  );

  it('the about screen scrolls (hero + card do not fit 360 dp with the header)', () => {
    expect(read('app/about.tsx')).toMatch(/<ScrollView[\s\S]*heroBlock[\s\S]*<\/ScrollView>/);
  });

  it('the coach stat buttons get the height, not the player strip', () => {
    const src = read('app/match/[id]/coach.tsx');
    expect(src).toMatch(/style=\{styles\.playerStrip\}/);
    expect(src).toMatch(/playerStrip:\s*\{\s*flexGrow:\s*0\s*\}/);
    expect(src).toMatch(/statsScroll:\s*\{\s*\.\.\.readableWidth/);
  });
});

describe('side insets once the phone is turned', () => {
  it('screens under a header protect bottom, left and right', () => {
    expect([...SCREEN_EDGES].sort()).toEqual(['bottom', 'left', 'right']);
    expect([...SCREEN_EDGES_IMMERSIVE].sort()).toEqual(['bottom', 'left', 'right', 'top']);
  });

  it.each([...SCREENS, 'src/features/scanner/ScannerSheet.tsx'])('%s never limits the safe area to the bottom only', (file) => {
    const src = read(file);
    expect(src).not.toMatch(/edges=\{\[\s*'bottom'\s*\]\}/);
    expect(src).not.toMatch(/edges=\{\[\s*'top',\s*'bottom'\s*\]\}/);
  });
});

describe('keyboard', () => {
  /** Android draws edge to edge: the window is not resized, the screen makes room itself */
  it('uses padding on both platforms', () => {
    expect(KEYBOARD_BEHAVIOR).toBe('padding');
    expect(read('src/components/ui/KeyboardAvoider.tsx')).not.toMatch(/Platform\.OS/);
  });

  const FILES_WITH_INPUTS = [...SCREENS, ...walk('src/components')].filter((f) => /<TextInput\b/.test(read(f)));

  it('the screens and sheets with text fields are known', () => {
    expect(FILES_WITH_INPUTS.length).toBeGreaterThanOrEqual(9);
  });

  /** Form steps rendered inside a screen that already avoids the keyboard */
  const RENDERED_INSIDE: Record<string, string> = {
    'src/components/tournament/WizardSteps.tsx': 'app/tournament/new.tsx',
  };

  it.each(FILES_WITH_INPUTS)('%s keeps its fields above the keyboard and scrolls', (file) => {
    const src = read(RENDERED_INSIDE[file] ?? file);
    expect(src).toMatch(/<KeyboardAvoider\b/);
    expect(src).not.toMatch(/<KeyboardAvoidingView\b/);
    expect(src).toMatch(/keyboardShouldPersistTaps="handled"/);
  });

  it('no screen or component uses KeyboardAvoidingView directly', () => {
    const offenders = [...walk('app'), ...walk('src')]
      .filter((f) => f !== 'src/components/ui/KeyboardAvoider.tsx')
      .filter((f) => /<KeyboardAvoidingView\b/.test(read(f)));
    expect(offenders).toEqual([]);
  });
});

describe('sheets and menus fit 360 dp', () => {
  it.each(['src/components/scoring/TeamNameSheet.tsx', 'src/components/tactical/PlayerEditSheet.tsx'])(
    '%s: never taller than the window, content scrolls, readable width on tablets',
    (file) => {
      const src = read(file);
      expect(src).toMatch(/kav:\s*\{[^}]*maxHeight:\s*'100%'[^}]*\}/);
      expect(src).toMatch(/kav:\s*\{[^}]*maxWidth:\s*CONTENT_MAX_WIDTH/);
      expect(src).toMatch(/sheet:\s*\{\s*flexShrink:\s*1/);
      expect(src).toMatch(/<ScrollView style=\{styles\.body\}/);
    },
  );

  it('tournament menu: 6 entries scroll inside a sheet limited to the window', () => {
    const src = read('app/tournament/[id]/index.tsx');
    expect(src).toMatch(/sheet:\s*\{\s*\.\.\.readableWidth,\s*maxHeight:\s*'100%'/);
    expect(src).toMatch(/<ScrollView style=\{styles\.sheetBody\}/);
  });

  it('add-player window: fields scroll, buttons stay reachable', () => {
    const src = read('app/team/[id].tsx');
    expect(src).toMatch(/<ScrollView style=\{styles\.modalBody\}/);
    expect(src).toMatch(/modalBodyContent:\s*\{\s*\.\.\.readableWidth/);
  });

  it('language list: limited height, list scrolls', () => {
    const src = read('app/(tabs)/settings.tsx');
    expect(src).toMatch(/maxHeight:\s*'80%'/);
    expect(src).toMatch(/<FlatList[\s\S]*languageChoices/);
  });
});

describe.each(LANDSCAPE_WINDOWS)('%s', (_name, window) => {
  it('export: settings in a side column, the preview keeps a usable width', () => {
    const l = exportLayout(window);
    expect(l.direction).toBe('row');
    expect(l.sideWidth).toBeGreaterThanOrEqual(SIDE_COLUMN.MIN);
    expect(l.sideWidth).toBeLessThanOrEqual(SIDE_COLUMN.MAX);
    expect(window.width - (l.sideWidth ?? 0) - 2 * 16).toBeGreaterThanOrEqual(240);
  });

  it.each([
    ['status bar', 24, 0],
    ['no inset', 0, 0],
    ['status bar + gesture bar', 24, 16],
  ])('onboarding slide fits between Skip and the footer (%s)', (_i, top, bottom) => {
    const l = onboardingLayout(window);
    expect(l.direction).toBe('row');
    expect(l.circle).toBe(ONBOARDING.CIRCLE_COMPACT);
    expect(l.contentHeight).toBeLessThanOrEqual(onboardingSlideRoom(window, top, bottom));
  });

  it('home: compact header', () => {
    expect(homeHeaderPadding(window)).toBe(HOME_HEADER.PADDING_COMPACT);
  });
});

describe.each(PORTRAIT_WINDOWS)('%s (portrait unchanged)', (_name, window) => {
  it('export keeps the preview below the settings', () => {
    expect(exportLayout(window)).toEqual({ direction: 'column' });
  });

  it('onboarding keeps the icon above the text, same sizes as before', () => {
    const l = onboardingLayout(window);
    expect(l.direction).toBe('column');
    expect(l.circle).toBe(120);
    expect(l.footer).toBe(ONBOARDING.FOOTER);
  });

  it('home header keeps its 32 dp padding', () => {
    expect(homeHeaderPadding(window)).toBe(32);
  });
});

describe('side column', () => {
  it('stays between its bounds', () => {
    expect(sideColumnWidth(640)).toBe(SIDE_COLUMN.MIN);
    expect(sideColumnWidth(2000)).toBe(SIDE_COLUMN.MAX);
    expect(sideColumnWidth(800)).toBe(320);
  });

  it('is narrower than the readable width', () => {
    expect(SIDE_COLUMN.MAX).toBeLessThan(CONTENT_MAX_WIDTH);
  });
});

describe('screens wired to the layout helpers', () => {
  it('export switches to the side column in landscape', () => {
    const src = read('app/tournament/[id]/export.tsx');
    expect(src).toMatch(/exportLayout\(\{ width, height \}\)/);
    expect(src).toMatch(/layout\.direction === 'row'/);
  });

  it('onboarding uses the landscape slide and stays on the same slide when turned', () => {
    const src = read('app/onboarding.tsx');
    expect(src).toMatch(/onboardingLayout\(\{ width, height \}\)/);
    expect(src).toMatch(/scrollToOffset\(\{ offset: index \* width, animated: false \}\)/);
  });

  it('lineup puts the two teams side by side in landscape', () => {
    const src = read('app/match/[id]/lineup.tsx');
    expect(src).toMatch(/landscape && styles\.scrollRow/);
    expect((src.match(/inRow=\{landscape\}/g) ?? []).length).toBe(2);
  });

  it('home tightens its header in landscape', () => {
    expect(read('app/(tabs)/index.tsx')).toMatch(/homeHeaderPadding\(\{ width, height \}\)/);
  });
});
