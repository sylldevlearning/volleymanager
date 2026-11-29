/**
 * 1.3 step 1b: one shared Button (docs/plans/1.3.md §1.4).
 */
import fs from 'fs';
import path from 'path';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { Button, BUTTON_HEIGHT } from '../src/components/ui/Button';
import { THEMES } from '../src/theme/colors';
import { useSettingsStore } from '../src/stores/settingsStore';
import { MAX_FONT_SCALE } from '../src/components/ui/Text';

const root = path.join(__dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

beforeEach(() => useSettingsStore.setState({ appearance: 'dark' }));

const flat = (el: { props: { style?: unknown } }) =>
  StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

describe('Button', () => {
  it('shows its label and is announced as a button', () => {
    render(<Button label="Commencer" onPress={() => {}} />);
    expect(screen.getByRole('button', { name: 'Commencer' })).toBeTruthy();
  });

  it('calls onPress', () => {
    const onPress = jest.fn();
    render(<Button label="OK" onPress={onPress} />);
    fireEvent.press(screen.getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('disabled: no press, announced as disabled', () => {
    const onPress = jest.fn();
    render(<Button label="OK" onPress={onPress} disabled />);
    const btn = screen.getByRole('button');
    fireEvent.press(btn);
    expect(onPress).not.toHaveBeenCalled();
    expect(btn.props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('loading: spinner instead of a second press, announced as busy', () => {
    const onPress = jest.fn();
    render(<Button label="OK" onPress={onPress} loading />);
    const btn = screen.getByRole('button');
    fireEvent.press(btn);
    expect(onPress).not.toHaveBeenCalled();
    expect(btn.props.accessibilityState).toMatchObject({ busy: true });
    expect(screen.getByTestId('button-spinner')).toBeTruthy();
  });

  it('48 dp high by default (touch target), 56 for the main action of a screen, 40 when small', () => {
    expect(BUTTON_HEIGHT).toEqual({ lg: 56, md: 48, sm: 40 });
    render(<Button label="A" onPress={() => {}} />);
    expect(flat(screen.getByRole('button')).minHeight).toBe(48);
    screen.unmount();
    render(<Button label="B" size="sm" onPress={() => {}} />);
    expect(flat(screen.getByRole('button')).minHeight).toBe(40);
  });

  it.each([
    ['primary', 'fill', 'onFill'],
    ['secondary', 'secondaryFill', 'onSecondaryFill'],
  ] as const)('%s: theme colours in both modes', (variant, bg, fg) => {
    for (const scheme of ['dark', 'light'] as const) {
      useSettingsStore.setState({ appearance: scheme });
      render(<Button label="X" variant={variant} onPress={() => {}} />);
      expect(flat(screen.getByRole('button')).backgroundColor).toBe(THEMES[scheme][bg]);
      expect(flat(screen.getByText('X')).color).toBe(THEMES[scheme][fg]);
      screen.unmount();
    }
  });

  it('outline and danger have no fill; danger text is the error colour', () => {
    render(<Button label="O" variant="outline" onPress={() => {}} />);
    expect(flat(screen.getByText('O')).color).toBe(THEMES.dark.textPrimary);
    screen.unmount();
    render(<Button label="D" variant="danger" onPress={() => {}} />);
    expect(flat(screen.getByRole('button')).backgroundColor).toBe('transparent');
    expect(flat(screen.getByText('D')).color).toBe(THEMES.dark.error);
  });

  it('one line that shrinks for long languages, phone font capped', () => {
    render(<Button label="Commencer le match" onPress={() => {}} />);
    const text = screen.getByText('Commencer le match');
    expect(text.props.numberOfLines).toBe(1);
    expect(text.props.adjustsFontSizeToFit).toBe(true);
    expect(text.props.maxFontSizeMultiplier).toBe(MAX_FONT_SCALE);
  });
});

describe('screens use the shared Button for their main action', () => {
  it.each([
    'app/match/new.tsx',
    'app/arbitrage/new.tsx',
    'app/match/[id]/lineup.tsx',
    'app/team/new.tsx',
    'app/team/[id].tsx',
    'app/tournament/index.tsx',
    'app/tournament/new.tsx',
    'app/tournament/[id]/schedule.tsx',
    'app/onboarding.tsx',
    'src/components/tournament/TeamLibrarySheet.tsx',
    'src/components/scoring/TeamNameSheet.tsx',
    'src/components/tactical/PlaybookSheet.tsx',
    'src/components/tactical/PlayerEditSheet.tsx',
  ])('%s', (file) => {
    expect(read(file)).toMatch(/<Button\b/);
  });
});
