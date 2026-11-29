/**
 * 1.3 step 1c — n°6 match summary (docs/plans/1.3.md §1.4):
 * one score block, uniform section cards shared with the other stats screens.
 */
import fs from 'fs';
import path from 'path';
import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { Section } from '../src/components/ui/Section';
import { useSettingsStore } from '../src/stores/settingsStore';

const root = path.join(__dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

beforeEach(() => useSettingsStore.setState({ appearance: 'dark' }));

describe('Section card', () => {
  it('shows its title, an optional value on the right, a hint and its content', () => {
    render(
      <Section title="Sets" right="3/5" hint="Taux de réussite">
        <Text>contenu</Text>
      </Section>,
    );
    expect(screen.getByText('Sets')).toBeTruthy();
    expect(screen.getByText('3/5')).toBeTruthy();
    expect(screen.getByText('Taux de réussite')).toBeTruthy();
    expect(screen.getByText('contenu')).toBeTruthy();
  });

  it('the title is announced as a header', () => {
    render(<Section title="Joueurs"><Text>x</Text></Section>);
    expect(screen.getByRole('header', { name: 'Joueurs' })).toBeTruthy();
  });

  it('works without a title (empty state card)', () => {
    render(<Section><Text>vide</Text></Section>);
    expect(screen.getByText('vide')).toBeTruthy();
    expect(screen.queryByRole('header')).toBeNull();
  });
});

describe('stats screens share the same section card', () => {
  it.each([
    'app/match/[id]/summary.tsx',
    'app/match/[id]/stats.tsx',
    'app/match/[id]/player-stats/[playerId].tsx',
    'app/player/[id]/stats.tsx',
  ])('%s', (file) => {
    const src = read(file);
    expect(src).toMatch(/<Section\b/);
    expect(src).not.toMatch(/\n  section: \{/); // no local copy of the card style
  });
});

describe('match summary', () => {
  const src = read('app/match/[id]/summary.tsx');

  it('winner, set score and set-by-set scores sit in one score block', () => {
    expect(src).not.toMatch(/winnerBanner/);
    expect(src).toMatch(/styles\.scoreCard[\s\S]*t\('match\.winner'\)[\s\S]*TeamScore[\s\S]*styles\.setChip/);
  });

  it('actions use the shared Button (no emoji in the label)', () => {
    expect(src).toMatch(/<Button[\s\S]*t\('stats\.detailed'\)/);
    expect(src).toMatch(/<Button[\s\S]*t\('summary\.backToMenu'\)/);
    expect(src).not.toMatch(/🏠/);
  });

  it('no negative margin to pull a hint under its title', () => {
    expect(src).not.toMatch(/margin\w*: -\d/);
  });
});
