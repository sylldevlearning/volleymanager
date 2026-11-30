/**
 * 1.3 step 2.3 (docs/plans/1.3.md §0, §2.5): turning the device in the middle of a
 * match loses nothing — score, open sheet, selection in progress, timeout countdown.
 *
 * - The score lives in the scoring store (event sourcing), outside the screen tree.
 * - Sheets, selection and countdown live in components that rotation must not
 *   remount: the screens keep one slot for the playing area and the sheets after
 *   it, and a sheet's frame keeps the same tree in both orientations.
 */
import fs from 'fs';
import path from 'path';
import { useState } from 'react';
import { Dimensions, Pressable, StyleSheet, Text, View } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SheetFrame } from '../src/components/ui/SheetFrame';
import { TimeoutTimerSheet } from '../src/components/scoring/TimeoutTimerSheet';
import { sidePanelWidth } from '../src/features/match/landscapeLayout';
import { useSettingsStore } from '../src/stores/settingsStore';

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-audio', () => ({
  useAudioPlayer: () => ({ seekTo: jest.fn(), play: jest.fn() }),
  setAudioModeAsync: jest.fn(async () => {}),
}));
jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(),
  impactAsync: jest.fn(),
  NotificationFeedbackType: { Warning: 'warning' },
  ImpactFeedbackStyle: { Medium: 'medium' },
}));

const root = path.join(__dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

const PORTRAIT = { width: 360, height: 640 }; // Galaxy S7
const LANDSCAPE = { width: 640, height: 360 };

function rotate(size: { width: number; height: number }) {
  act(() => {
    Dimensions.set({
      window: { ...size, scale: 3, fontScale: 1 },
      screen: { ...size, scale: 3, fontScale: 1 },
    });
  });
}

const flat = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style);

beforeEach(() => {
  useSettingsStore.setState({ appearance: 'dark' });
  rotate(PORTRAIT);
});

/** A selection in progress inside a sheet (like the player picked in the substitution sheet) */
function Picker() {
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <View>
      <Pressable onPress={() => setPicked('#7')} accessibilityRole="button"><Text>pick #7</Text></Pressable>
      <Text>{picked ? `picked ${picked}` : 'nothing picked'}</Text>
    </View>
  );
}

describe('sheet frame: bottom sheet in portrait, side panel in landscape', () => {
  it('portrait: sheet under the backdrop, full width', () => {
    render(<SheetFrame sheetStyle={{ maxHeight: '85%' }} testID="frame"><Picker /></SheetFrame>);
    expect(flat('frame').flexDirection).not.toBe('row');
    expect(flat('frame-sheet').width).toBeUndefined();
  });

  it('landscape 640 × 360: full-height panel on the right', () => {
    rotate(LANDSCAPE);
    render(<SheetFrame sheetStyle={{ maxHeight: '85%' }} testID="frame"><Picker /></SheetFrame>);
    expect(flat('frame').flexDirection).toBe('row');
    expect(flat('frame-sheet')).toMatchObject({ width: sidePanelWidth(LANDSCAPE), height: '100%', maxHeight: '100%' });
    expect(sidePanelWidth(LANDSCAPE)).toBeLessThanOrEqual(LANDSCAPE.width - 200); // the score stays visible
  });

  it('rotating with a sheet open keeps the selection in progress', () => {
    render(<SheetFrame sheetStyle={{}} testID="frame"><Picker /></SheetFrame>);
    fireEvent.press(screen.getByText('pick #7'));
    rotate(LANDSCAPE);
    expect(screen.getByText('picked #7')).toBeTruthy();
    expect(flat('frame').flexDirection).toBe('row');
    rotate(PORTRAIT);
    expect(screen.getByText('picked #7')).toBeTruthy();
  });
});

describe('timeout countdown survives a rotation', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('keeps counting from where it was, now as a side panel', () => {
    render(<TimeoutTimerSheet visible teamName="Lions" teamColor="#1D4ED8" onEnd={() => {}} />);
    act(() => { jest.advanceTimersByTime(5000); });
    expect(screen.getByText('25')).toBeTruthy();

    rotate(LANDSCAPE);
    expect(screen.getByText('25')).toBeTruthy(); // not reset to 30
    expect(flat('timeout-card')).toMatchObject({ width: sidePanelWidth(LANDSCAPE), height: '100%' });

    act(() => { jest.advanceTimersByTime(3000); });
    expect(screen.getByText('22')).toBeTruthy();

    rotate(PORTRAIT);
    act(() => { jest.advanceTimersByTime(1000); });
    expect(screen.getByText('21')).toBeTruthy();
  });

  it('the countdown stays readable on a 360 dp high landscape phone', () => {
    rotate(LANDSCAPE);
    render(<TimeoutTimerSheet visible teamName="Lions" teamColor="#1D4ED8" onEnd={() => {}} />);
    const timer = StyleSheet.flatten(screen.getByText('30').props.style);
    expect(timer.fontSize).toBeGreaterThanOrEqual(48);
    expect(timer.lineHeight).toBeLessThanOrEqual(64);
  });
});

describe('match screens: rotation only swaps the playing area', () => {
  const SCREENS: Array<[string, string[]]> = [
    ['app/match/[id]/referee.tsx', ['<TeamNameSheet', '<TimeoutTimerSheet', '<SubstitutionSheet', '<TacticalBoard']],
    ['app/match/[id]/arbitrage.tsx', ['<TimeoutTimerSheet', '<SubstitutionSheet', '<SanctionSheet', '<SubstitutionRecapSheet']],
  ];

  describe.each(SCREENS)('%s', (file, sheets) => {
    const src = read(file);
    const slotStart = src.indexOf('      {/* One slot for the playing area');
    const main = src.slice(slotStart);

    it('one slot for the playing area, then the sheets in a fixed place', () => {
      expect(slotStart).toBeGreaterThan(src.indexOf('    <SafeAreaView style={styles.container}>\n'));
      const slotEnd = main.indexOf('\n      )}\n');
      expect(main.slice(0, slotEnd)).toMatch(/\{landscape \? \(/);
      for (const sheet of sheets) {
        expect(main.indexOf(sheet)).toBeGreaterThan(slotEnd); // never inside a branch of the slot
      }
    });

    it('no key or remount tied to the orientation', () => {
      expect(src).not.toMatch(/key=\{[^}]*(landscape|orientation|width)/);
    });

    it('the sheet / timeout / selection state lives in the screen, not in the layout branch', () => {
      for (const state of ['showSubSheet', 'showTimeoutSheet']) {
        expect(src).toMatch(new RegExp(`const \\[${state}, set\\w+\\] = useState`));
      }
    });

    it('the score comes from the scoring store', () => {
      expect(src).toMatch(/scoreHome, scoreAway[\s\S]*= useScoringStore\(\)/);
    });
  });

  it('quick match: the "who scored" selection is screen state', () => {
    expect(read('app/match/[id]/referee.tsx')).toMatch(/const \[attribution, setAttribution\] = useState/);
  });

  it('arbitrage: the player tapped on court and the sanction side are screen state', () => {
    const src = read('app/match/[id]/arbitrage.tsx');
    expect(src).toMatch(/const \[preselectedOut, setPreselectedOut\] = useState/);
    expect(src).toMatch(/const \[sanctionSide, setSanctionSide\] = useState/);
    expect(src).toMatch(/const \[showSanctionSheet, setShowSanctionSheet\] = useState/);
  });
});
