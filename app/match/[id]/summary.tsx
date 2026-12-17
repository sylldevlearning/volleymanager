import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../../src/components/ui/Text';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Trophy, BarChart2, Home } from 'lucide-react-native';

import { getMatchById, getSetsForMatch } from '../../../src/services/matchService';
import { getTeamById } from '../../../src/services/teamService';
import { getPlayerStatsForMatch } from '../../../src/services/statsService';
import { computeScore, getEventsForSet } from '../../../src/services/eventService';
import { summarizeMatch } from '../../../src/features/match/matchSummary';
import { getPlayersByTeam } from '../../../src/services/playerService';
import type { Match, MatchSet } from '../../../src/models/match';
import type { Team } from '../../../src/models/team';
import type { Player } from '../../../src/models/player';
import type { PlayerStats } from '../../../src/models/stats';
import {
  pointBreakdown,
  playersByTeam,
  pointsScored,
  radarValues,
  successRates,
  sumStats,
  SUMMARY_RADAR,
  type PointBreakdown,
} from '../../../src/features/match/summaryStats';
import { getPlayerDisplayName } from '../../../src/features/players/player-helpers';
import { RadarChart } from '../../../src/components/stats/RadarChart';
import { Button } from '../../../src/components/ui/Button';
import { Section } from '../../../src/components/ui/Section';
import { palette, spacing, radius, readableWidth } from '../../../src/theme/tokens';
import { useInterstitialAd } from '../../../src/components/ads/useInterstitialAd';
import { maybeRequestReview } from '../../../src/features/review/reviewPrompt';
import { encodeResultQr, resultQrOf } from '../../../src/features/tournament/matchQr';
import { ResultQrCard } from '../../../src/components/qr/ResultQrCard';
import { useThemedStyles, useAppTheme, type AppTheme } from '../../../src/theme/useAppTheme';
import { font } from '../../../src/theme/typography';

export default function SummaryScreen() {
  const colors = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const { id, justFinished } = useLocalSearchParams<{ id: string; justFinished?: string }>();
  const { t } = useTranslation();
  const router = useRouter();

  const [match, setMatch] = useState<Match | null>(null);
  const [sets, setSets] = useState<MatchSet[]>([]);
  const [homeTeam, setHomeTeam] = useState<Team | null>(null);
  const [awayTeam, setAwayTeam] = useState<Team | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [stats, setStats] = useState<PlayerStats[]>([]);
  const [liveScores, setLiveScores] = useState<Record<string, { home: number; away: number }>>({});

  const { show } = useInterstitialAd();
  const hasShownAd = useRef(false);
  useEffect(() => {
    if (!hasShownAd.current) {
      hasShownAd.current = true;
      show();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Positive moment: a match was just won (not a history visit). Small delay so the
  // summary is on screen before Google's dialog; it decides itself whether to show.
  useEffect(() => {
    if (justFinished !== '1') return;
    const timer = setTimeout(() => { maybeRequestReview(); }, 1500);
    return () => clearTimeout(timer);
  }, [justFinished]);

  useEffect(() => {
    async function load() {
      if (!id) return;
      const [m, s] = await Promise.all([getMatchById(id), getSetsForMatch(id)]);
      if (!m) return;
      setMatch(m);
      setSets(s);
      // Sets without a winner (match stopped mid-set): their points come from the events
      const live: Record<string, { home: number; away: number }> = {};
      for (const set of s.filter((x) => !x.winnerTeamId)) {
        live[set.id] = computeScore(await getEventsForSet(id, set.id));
      }
      setLiveScores(live);

      const [home, away, ps, homePlayers, awayPlayers] = await Promise.all([
        getTeamById(m.teamHomeId),
        getTeamById(m.teamAwayId),
        getPlayerStatsForMatch(id),
        getPlayersByTeam(m.teamHomeId),
        getPlayersByTeam(m.teamAwayId),
      ]);
      setHomeTeam(home);
      setAwayTeam(away);
      setStats(ps);
      setPlayers([...homePlayers, ...awayPlayers]);
    }
    load();
  }, [id]);

  if (!match || !homeTeam || !awayTeam) {
    return (
      <View style={styles.loading}>
        <Text style={styles.loadingText}>{t('common.loading')}</Text>
      </View>
    );
  }

  const summary = summarizeMatch(match, sets, liveScores);
  const { setsHome, setsAway } = summary;
  const winner = summary.winnerTeamId === match.teamHomeId ? homeTeam
    : summary.winnerTeamId === match.teamAwayId ? awayTeam : null;
  // Quick match started from a tournament match QR: the organiser scans its result
  const resultQr = resultQrOf(match, homeTeam.name, awayTeam.name, sets);

  const homePlayers = players.filter((p) => p.teamId === match.teamHomeId);
  const awayPlayers = players.filter((p) => p.teamId === match.teamAwayId);
  const homeIds = new Set(homePlayers.map((p) => p.id));
  const awayIds = new Set(awayPlayers.map((p) => p.id));
  const homeTotals = sumStats(stats.filter((ps) => homeIds.has(ps.playerId)));
  const awayTotals = sumStats(stats.filter((ps) => awayIds.has(ps.playerId)));
  const groups = playersByTeam(stats, homePlayers, awayPlayers);
  const hasPlayerStats = groups.length > 0;

  // Team score over the sets shown (a stopped set counts with its points)
  const homePoints = summary.sets.reduce((n, x) => n + x.scoreHome, 0);
  const awayPoints = summary.sets.reduce((n, x) => n + x.scoreAway, 0);
  const homeColor = homeTeam.color || palette.teamHome;
  const awayColor = palette.teamAway;
  const axes = [t('stats.serve'), t('stats.attack'), t('stats.block'), t('stats.reception'), t('stats.defense')];
  const homeRadar = radarValues(homeTotals);
  const awayRadar = radarValues(awayTotals);
  const hasRadar = [...homeRadar, ...awayRadar].some((v) => v > 0);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.scoreCard}>
          {winner && (
            <View style={styles.winnerRow}>
              <Trophy size={18} color={colors.gold} />
              <Text style={styles.winnerLabel}>{t('match.winner')}</Text>
            </View>
          )}
          <View style={styles.scoreRow}>
            <TeamScore name={homeTeam.name} color={homeColor} sets={setsHome} state={teamState(match.teamHomeId)} />
            <Text style={styles.vs}>–</Text>
            <TeamScore name={awayTeam.name} color={awayColor} sets={setsAway} state={teamState(match.teamAwayId)} />
          </View>
          {summary.sets.length > 0 && (
            <View style={styles.setChips}>
              {summary.sets.map((set) => {
                const homeWon = set.scoreHome > set.scoreAway;
                const awayWon = set.scoreAway > set.scoreHome;
                return (
                  <View key={set.id} style={[styles.setChip, set.stopped && styles.setChipStopped]}>
                    <Text style={styles.setChipLabel} numberOfLines={1}>
                      {t(set.stopped ? 'summary.setStopped' : 'summary.setNumber', { n: set.setNumber })}
                    </Text>
                    <Text style={styles.setChipScore}>
                      <Text style={homeWon ? [styles.setChipWon, { color: homeColor }] : undefined}>{set.scoreHome}</Text>
                      {' – '}
                      <Text style={awayWon ? [styles.setChipWon, { color: awayColor }] : undefined}>{set.scoreAway}</Text>
                    </Text>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {summary.stopped && (
          <Section>
            <View style={styles.stoppedBody}>
              <Text style={styles.stoppedTitle}>{t('summary.stopped')}</Text>
              <Text style={styles.stoppedHint}>{t('summary.stoppedHint')}</Text>
            </View>
          </Section>
        )}

        {resultQr && <ResultQrCard value={encodeResultQr(resultQr)} result={resultQr} />}

        <Section
          title={t('summary.teamStats')}
          right={
            <View style={styles.legendRow}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: homeColor }]} />
                <Text style={styles.legendText} numberOfLines={1}>{homeTeam.name}</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: awayColor }]} />
                <Text style={styles.legendText} numberOfLines={1}>{awayTeam.name}</Text>
              </View>
            </View>
          }
        >
          {hasPlayerStats ? (
            <>
              {hasRadar && (
                <View style={styles.radarWrap}>
                  <RadarChart
                    metrics={axes.map((label) => ({ label, value: 0 }))}
                    series={[{ values: homeRadar, color: homeColor }, { values: awayRadar, color: awayColor }]}
                    size={SUMMARY_RADAR.width}
                    height={SUMMARY_RADAR.height}
                  />
                </View>
              )}
              <Text style={styles.subTitle}>{t('summary.pointsBreakdown')}</Text>
              <PointsTable
                home={{ name: homeTeam.name, color: homeColor, breakdown: pointBreakdown(homePoints, homeTotals, awayTotals) }}
                away={{ name: awayTeam.name, color: awayColor, breakdown: pointBreakdown(awayPoints, awayTotals, homeTotals) }}
              />
            </>
          ) : (
            <Text style={styles.noStats}>{t('summary.noTeamStats')}</Text>
          )}
        </Section>

        <Button
          label={t('stats.detailed')}
          variant="outline"
          icon={<BarChart2 size={18} color={colors.textPrimary} />}
          onPress={() => router.push(`/match/${id}/stats` as never)}
        />

        {hasPlayerStats && (
          <Section title={t('summary.playerStats')} hint={t('summary.successRates')}>
            <View style={styles.groupsGap} />
            {groups.map((group) => {
              const isHome = group.side === 'home';
              const teamColor = isHome ? homeColor : awayColor;
              return (
                <View key={group.side}>
                  <View style={styles.teamGroupHeader}>
                    <View style={[styles.legendDot, { backgroundColor: teamColor }]} />
                    <Text style={styles.teamGroupName} numberOfLines={1}>{isHome ? homeTeam.name : awayTeam.name}</Text>
                  </View>
                  {group.players.map(({ player, stats: ps }) => (
                    <PlayerStatCard key={player.id} player={player} stats={ps} teamColor={teamColor} axes={axes} />
                  ))}
                </View>
              );
            })}
          </Section>
        )}

        <Button
          label={t('summary.backToMenu')}
          icon={<Home size={20} color={colors.onFill} />}
          size="lg"
          onPress={() => router.replace('/')}
          style={styles.backToMenu}
        />
      </ScrollView>
    </SafeAreaView>
  );

  function teamState(teamId: string): TeamResult {
    if (!winner) return 'none';
    return winner.id === teamId ? 'won' : 'lost';
  }
}

type TeamResult = 'won' | 'lost' | 'none';

function TeamScore({ name, color, sets, state }: { name: string; color: string; sets: number; state: TeamResult }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.teamScore}>
      <Text style={[styles.teamScoreName, state === 'won' && styles.teamScoreNameWon]} numberOfLines={2}>{name}</Text>
      <Text style={[styles.teamScoreSets, { color }, state === 'lost' && styles.teamScoreLost]}>{sets}</Text>
    </View>
  );
}

function PlayerStatCard({
  player,
  stats,
  teamColor,
  axes,
}: {
  player: Player;
  stats: PlayerStats;
  teamColor: string;
  axes: string[];
}) {
  const styles = useThemedStyles(makeStyles);
  const { t } = useTranslation();
  const rates = successRates(stats);
  const values = radarValues(stats);
  const hasData = values.some((v) => v > 0);

  return (
    <View style={styles.playerCard}>
      <View style={styles.playerCardHeader}>
        <View style={[styles.playerTeamBar, { backgroundColor: teamColor }]} />
        <Text style={styles.playerStatName}>
          #{player.number} {getPlayerDisplayName(player)}
        </Text>
      </View>

      <View style={styles.playerCardBody}>
        <View style={styles.statGrid}>
          <StatCell label={t('stats.short.aces')} value={stats.serveAce} />
          <StatCell label={t('stats.short.points')} value={pointsScored(stats)} />
          <StatCell label={t('stats.short.serve')} value={rates.serve} suffix="%" />
          <StatCell label={t('stats.short.attack')} value={rates.attack} suffix="%" />
          <StatCell label={t('stats.short.reception')} value={rates.reception} suffix="%" />
        </View>
        {hasData && (
          <View style={styles.radarWrap}>
            <RadarChart
              metrics={axes.map((label, i) => ({ label, value: values[i] }))}
              size={SUMMARY_RADAR.width}
              height={SUMMARY_RADAR.height}
              color={teamColor}
            />
          </View>
        )}
      </View>
    </View>
  );
}

interface TeamPoints { name: string; color: string; breakdown: PointBreakdown }

/** Attack, block, ace, opponent faults (and undetailed points): count and share, side by side. */
function PointsTable({ home, away }: { home: TeamPoints; away: TeamPoints }) {
  const styles = useThemedStyles(makeStyles);
  const { t } = useTranslation();
  const kinds = home.breakdown.rows.map((r) => r.kind);
  for (const r of away.breakdown.rows) if (!kinds.includes(r.kind)) kinds.push(r.kind);
  const cell = (team: TeamPoints, kind: string) => {
    const row = team.breakdown.rows.find((r) => r.kind === kind);
    return row ? `${row.count} (${row.percent} %)` : '0 (0 %)';
  };
  return (
    <View style={styles.pointsTable}>
      <View style={styles.pointsRow}>
        <Text style={styles.pointsKind} />
        <View style={[styles.pointsHead, { backgroundColor: home.color }]} />
        <View style={[styles.pointsHead, { backgroundColor: away.color }]} />
      </View>
      {kinds.map((kind) => (
        <View key={kind} style={styles.pointsRow}>
          <Text style={styles.pointsKind} numberOfLines={2}>{t(`stats.pointTypes.${kind}`)}</Text>
          <Text style={styles.pointsValue}>{cell(home, kind)}</Text>
          <Text style={styles.pointsValue}>{cell(away, kind)}</Text>
        </View>
      ))}
      <View style={[styles.pointsRow, styles.pointsTotalRow]}>
        <Text style={[styles.pointsKind, styles.pointsTotal]}>{t('stats.total')}</Text>
        <Text style={[styles.pointsValue, styles.pointsTotal]}>{home.breakdown.total}</Text>
        <Text style={[styles.pointsValue, styles.pointsTotal]}>{away.breakdown.total}</Text>
      </View>
    </View>
  );
}

function StatCell({ label, value, suffix = '' }: { label: string; value: number; suffix?: string }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.statCell}>
      <Text style={styles.statCellValue}>{value}{suffix}</Text>
      <Text style={styles.statCellLabel}>{label}</Text>
    </View>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: a.background },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: a.background,
  },
  loadingText: { color: a.textSecondary, fontFamily: 'Inter_400Regular' },
  scroll: { ...readableWidth, padding: spacing[5], gap: spacing[4] },
  winnerLabel: {
    fontSize: font.caption,
    fontFamily: 'Inter_700Bold',
    color: a.gold,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  scoreCard: {
    backgroundColor: a.backgroundSurface,
    borderRadius: radius[4],
    borderWidth: 1,
    borderColor: a.backgroundElevated,
    padding: spacing[4],
    gap: spacing[3],
  },
  winnerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing[2] },
  scoreRow: { flexDirection: 'row', alignItems: 'center' },
  teamScore: { flex: 1, alignItems: 'center', gap: spacing[1] },
  teamScoreName: {
    fontSize: font.body,
    fontFamily: 'Inter_600SemiBold',
    color: a.textSecondary,
    textAlign: 'center',
  },
  teamScoreNameWon: { fontFamily: 'Inter_700Bold', color: a.textPrimary },
  teamScoreLost: { opacity: 0.45 },
  // fontSize 52: score figure, not text
  teamScoreSets: { fontSize: 52, fontFamily: 'Inter_900Black', lineHeight: 56 }, // score figure
  vs: { fontSize: font.title, fontFamily: 'Inter_500Medium', color: a.textMuted, marginHorizontal: spacing[2] },
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing[3], rowGap: spacing[1], flexShrink: 1 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing[1], maxWidth: '100%' },
  subTitle: { fontSize: font.label, fontFamily: 'Inter_600SemiBold', color: a.textSecondary, paddingHorizontal: spacing[4], paddingTop: spacing[2], paddingBottom: spacing[1] },
  teamGroupHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], paddingHorizontal: spacing[4], paddingVertical: spacing[2], backgroundColor: a.backgroundElevated },
  teamGroupName: { flex: 1, fontSize: font.label, fontFamily: 'Inter_700Bold', color: a.textPrimary },
  pointsTable: { paddingHorizontal: spacing[4], paddingBottom: spacing[3] },
  pointsRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing[1], gap: spacing[2] },
  pointsHead: { flex: 1, height: 4, borderRadius: radius[1] },
  pointsKind: { flex: 1.3, fontSize: font.label, fontFamily: 'Inter_500Medium', color: a.textSecondary },
  pointsValue: { flex: 1, fontSize: font.label, fontFamily: 'Inter_600SemiBold', color: a.textPrimary, textAlign: 'center' },
  pointsTotalRow: { borderTopWidth: 1, borderTopColor: a.backgroundElevated, marginTop: spacing.half },
  pointsTotal: { fontFamily: 'Inter_700Bold', color: a.textPrimary },
  legendDot: { width: 8, height: 8, borderRadius: radius[1] },
  legendText: { fontSize: font.caption, fontFamily: 'Inter_500Medium', color: a.textSecondary },
  noStats: {
    fontSize: font.label,
    fontFamily: 'Inter_400Regular',
    color: a.textMuted,
    padding: spacing[4],
  },
  stoppedBody: { padding: spacing[4], alignItems: 'center', gap: spacing[1] },
  setChips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing[2] },
  setChip: {
    minWidth: 72,
    alignItems: 'center',
    paddingVertical: spacing[1],
    paddingHorizontal: spacing[2],
    borderRadius: radius[2],
    backgroundColor: a.backgroundElevated,
  },
  setChipStopped: { borderWidth: 1, borderStyle: 'dashed', borderColor: a.textMuted, backgroundColor: 'transparent' },
  setChipLabel: { fontSize: font.caption, fontFamily: 'Inter_500Medium', color: a.textMuted },
  setChipScore: { fontSize: font.body, fontFamily: 'Inter_600SemiBold', color: a.textSecondary },
  setChipWon: { fontFamily: 'Inter_700Bold' },
  groupsGap: { height: spacing[2] },
  backToMenu: { marginTop: spacing[2] },
  stoppedTitle: { fontSize: font.headline, fontFamily: 'Inter_700Bold', color: a.textPrimary },
  stoppedHint: { fontSize: font.label, fontFamily: 'Inter_400Regular', color: a.textSecondary, textAlign: 'center' },
  playerCard: {
    borderBottomWidth: 1,
    borderBottomColor: a.backgroundElevated,
  },
  playerCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing[3],
    paddingHorizontal: spacing[4],
    gap: spacing[2],
  },
  playerTeamBar: { width: 3, height: 20, borderRadius: radius[1] },
  playerStatName: { fontSize: font.body, fontFamily: 'Inter_600SemiBold', color: a.textPrimary },
  playerCardBody: {
    alignItems: 'stretch',
    paddingHorizontal: spacing[4],
    paddingBottom: spacing[3],
    gap: spacing[3],
  },
  radarWrap: { alignItems: 'center', justifyContent: 'center' },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: spacing[2] },
  statCell: { minWidth: 48, alignItems: 'center' },
  statCellValue: { fontSize: font.headline, fontFamily: 'Inter_700Bold', color: a.textPrimary },
  statCellLabel: {
    fontSize: font.caption,
    fontFamily: 'Inter_500Medium',
    color: a.textMuted,
    marginTop: spacing.half,
  },
});
