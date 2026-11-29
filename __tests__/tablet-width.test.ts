/**
 * 1.3 step 1c — n°7 tablets (docs/plans/1.3.md §1.4): lists, forms and settings
 * stay at a readable width (720 dp, centred) instead of stretching across a
 * tablet. On phones (< 720 dp) nothing changes. Scoring, arbitrage, lineup and
 * the tactical board are left out: they get their own landscape layout (§2.3).
 */
import fs from 'fs';
import path from 'path';
import { CONTENT_MAX_WIDTH, readableWidth } from '../src/theme/tokens';

const root = path.join(__dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');
const styleOf = (src: string, name: string) => src.match(new RegExp(`\\n  ${name}: \\{([^{}]*)\\}`))?.[1];

it('readable width: 720 dp, full width below, centred', () => {
  expect(CONTENT_MAX_WIDTH).toBe(720);
  expect(readableWidth).toEqual({ width: '100%', maxWidth: 720, alignSelf: 'center' });
});

const CONTAINERS: Array<[string, string[]]> = [
  ['app/(tabs)/index.tsx', ['scroll', 'footer']],
  ['app/(tabs)/matches.tsx', ['list']],
  ['app/(tabs)/settings.tsx', ['scroll']],
  ['app/(tabs)/teams.tsx', ['list']],
  ['app/about.tsx', ['section']],
  ['app/onboarding.tsx', ['footer']],
  ['app/arbitrage/new.tsx', ['scroll', 'footer']],
  ['app/match/new.tsx', ['scroll']],
  ['app/match/[id]/summary.tsx', ['scroll']],
  ['app/match/[id]/stats.tsx', ['scroll']],
  ['app/match/[id]/player-stats/[playerId].tsx', ['scroll']],
  ['app/player/[id]/stats.tsx', ['scroll']],
  ['app/team/[id].tsx', ['list']],
  ['app/team/new.tsx', ['scroll']],
  ['app/tournament/index.tsx', ['list', 'footer']],
  ['app/tournament/new.tsx', ['scroll', 'footer']],
  ['app/tournament/[id]/index.tsx', ['list']],
  ['app/tournament/[id]/levels.tsx', ['scroll']],
  ['app/tournament/[id]/match/[matchId].tsx', ['scroll', 'footer']],
  ['app/tournament/[id]/qr/[matchId].tsx', ['scroll']],
  ['app/tournament/[id]/round/[round].tsx', ['scroll']],
  ['app/tournament/[id]/scan-result.tsx', ['scroll', 'footer']],
  ['app/tournament/[id]/schedule.tsx', ['scroll', 'footer']],
  ['app/tournament/[id]/teams.tsx', ['list']],
];

describe.each(CONTAINERS)('%s', (file, names) => {
  const src = read(file);
  it.each(names)('%s keeps a readable width', (name) => {
    expect(styleOf(src, name)).toMatch(/\.\.\.readableWidth/);
  });
});

it.each([
  'app/match/[id]/referee.tsx',
  'app/match/[id]/arbitrage.tsx',
  'app/match/[id]/lineup.tsx',
  'src/components/tactical/TacticalBoard.tsx',
])('%s is left for its own landscape layout', (file) => {
  expect(read(file)).not.toMatch(/readableWidth/);
});
