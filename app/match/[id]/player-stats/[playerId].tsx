import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View, ActivityIndicator } from 'react-native';
import { Text } from '../../../../src/components/ui/Text';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { formatDate } from '../../../../src/i18n/format';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';
import { Pressable } from 'react-native';

import {
  getPlayerMatchStats,
  getPlayerSetStats,
  type PlayerMatchStats,
} from '../../../../src/services/statsService';
import { getMatchById } from '../../../../src/services/matchService';
import { getTeamById } from '../../../../src/services/teamService';
import { getPlayerById } from '../../../../src/services/playerService';
import type { Player } from '../../../../src/models/player';
import type { Team } from '../../../../src/models/team';
import { RadarChart } from '../../../../src/components/stats/RadarChart';
import { ProgressBar } from '../../../../src/components/charts/ProgressBar';
import { LineChart } from '../../../../src/components/charts/LineChart';
import { StatCard } from '../../../../src/components/charts/StatCard';
import { getPlayerDisplayName } from '../../../../src/features/players/player-helpers';
import { useThemedStyles, useAppTheme, type AppTheme } from '../../../../src/theme/useAppTheme';
import { font } from '../../../../src/theme/typography';
import { spacing, radius, readableWidth } from '../../../../src/theme/tokens';
import { Section } from '../../../../src/components/ui/Section';

export default function PlayerStatsScreen() {
  const colors = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const { id: matchId, playerId } = useLocalSearchParams<{ id: string; playerId: string }>();
  const { t, i18n } = useTranslation();
  const router = useRouter();

  const [stats, setStats] = useState<PlayerMatchStats | null>(null);
  const [perSetStats, setPerSetStats] = useState<Map<number, PlayerMatchStats>>(new Map());
  const [player, setPlayer] = useState<Player | null>(null);
  const [team, setTeam] = useState<Team | null>(null);
  const [matchDate, setMatchDate] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      if (!matchId || !playerId) return;
      try {
        const [s, ss, p, m] = await Promise.all([
          getPlayerMatchStats(matchId, playerId),
          getPlayerSetStats(matchId, playerId),
          getPlayerById(playerId),
          getMatchById(matchId),
        ]);
        setStats(s);
        setPerSetStats(ss);
        setPlayer(p);
        if (m) {
          setMatchDate(formatDate(m.date, i18n.language));
          if (p) {
            const t2 = await getTeamById(p.teamId);
            setTeam(t2);
          }
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [matchId, playerId]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.color} />
      </View>
    );
  }

  if (!stats || !player) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>{t('stats.noData')}</Text>
      </View>
    );
  }

  const teamColor = team?.color ?? colors.accentSecondary;
  const displayName = getPlayerDisplayName(player);
  const position = player.position ? t(`player.positions.${player.position}`) : '';

  const radarMetrics = [
    { label: t('stats.categories.attack'), value: stats.attackEfficiency },
    { label: t('stats.categories.serve'), value: stats.serveEfficiency },
    { label: t('stats.categories.block'), value: stats.blockEfficiency },
    { label: t('stats.categories.reception'), value: stats.receptionPositive },
    { label: t('stats.categories.defense'), value: stats.defenseEfficiency },
    { label: t('stats.categories.setting'), value: stats.setEfficiency },
  ];
  const hasRadarData = radarMetrics.some((m) => m.value > 0);

  // Set progression data
  const setNumbers = Array.from(perSetStats.keys()).sort((a, b) => a - b);
  const lineData = setNumbers.map((n) => ({
    label: `S${n}`,
    value: perSetStats.get(n)?.attackEfficiency ?? 0,
  }));

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} accessibilityRole="button">
          <ArrowLeft size={22} color={colors.textSecondary} />
        </Pressable>
        <View style={styles.headerInfo}>
          <Text style={styles.playerName}>#{player.number} {displayName}</Text>
          <Text style={styles.playerMeta}>
            {[position, team?.name, matchDate].filter(Boolean).join(' · ')}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Summary row */}
        <View style={styles.summaryRow}>
          <StatCard
            label={t('stats.summary.points')}
            value={stats.totalPoints}
            accent={colors.success}
          />
          <StatCard
            label={t('stats.summary.faults')}
            value={stats.totalFaults}
            accent={colors.error}
          />
          <StatCard
            label={t('stats.summary.plusMinus')}
            value={stats.plusMinus >= 0 ? `+${stats.plusMinus}` : `${stats.plusMinus}`}
            accent={stats.plusMinus >= 0 ? colors.success : colors.error}
          />
        </View>

        {/* Radar */}
        {hasRadarData && (
          <Section title={t('stats.efficiency')}>
            <View style={styles.radarWrap}>
              <RadarChart metrics={radarMetrics} size={200} color={teamColor} />
            </View>
          </Section>
        )}

        {/* Attack detail */}
        {stats.attackTotal > 0 && (
          <Section title={t('stats.categories.attack')} right={`${stats.attackKill}/${stats.attackTotal}`}>
            <View style={styles.catBody}>
              <ProgressBar value={stats.attackEfficiency} showLabel={false} />
              <View style={styles.detailRow}>
                <DetailStat label={t('stats.attackStats.kills')} value={stats.attackKill} />
                <DetailStat label={t('stats.attackStats.faults')} value={stats.attackFault} />
                <DetailStat label={t('stats.attackStats.defended')} value={stats.attackDefended} />
              </View>
            </View>
          </Section>
        )}

        {/* Serve detail */}
        {stats.serveTotal > 0 && (
          <Section title={t('stats.categories.serve')} right={`${stats.serveAce}/${stats.serveTotal}`}>
            <View style={styles.catBody}>
              <ProgressBar value={stats.serveEfficiency} showLabel={false} />
              <View style={styles.detailRow}>
                <DetailStat label={t('stats.serveStats.aces')} value={stats.serveAce} />
                <DetailStat label={t('stats.serveStats.faults')} value={stats.serveFault} />
                <DetailStat label={t('stats.serveStats.inPlay')} value={stats.serveIn} />
              </View>
            </View>
          </Section>
        )}

        {/* Block detail */}
        {stats.blockTotal > 0 && (
          <Section title={t('stats.categories.block')} right={`${stats.blockKill}/${stats.blockTotal}`}>
            <View style={styles.catBody}>
              <ProgressBar value={stats.blockEfficiency} showLabel={false} />
              <View style={styles.detailRow}>
                <DetailStat label={t('stats.blockStats.kills')} value={stats.blockKill} />
                <DetailStat label={t('stats.blockStats.touches')} value={stats.blockTouch} />
                <DetailStat label={t('stats.blockStats.faults')} value={stats.blockFault} />
              </View>
            </View>
          </Section>
        )}

        {/* Reception detail */}
        {stats.receptionTotal > 0 && (
          <Section title={t('stats.categories.reception')} right={`${stats.receptionA + stats.receptionB}/${stats.receptionTotal}`}>
            <View style={styles.catBody}>
              <ProgressBar value={stats.receptionPositive} showLabel={false} />
              <View style={styles.detailRow}>
                <DetailStat label="A" value={stats.receptionA} />
                <DetailStat label="B" value={stats.receptionB} />
                <DetailStat label="C" value={stats.receptionC} />
                <DetailStat label="D" value={stats.receptionD} />
              </View>
            </View>
          </Section>
        )}

        {/* Defense detail */}
        {stats.defenseTotal > 0 && (
          <Section title={t('stats.categories.defense')} right={`${stats.defenseSuccess}/${stats.defenseTotal}`}>
            <View style={styles.catBody}>
              <ProgressBar value={stats.defenseEfficiency} showLabel={false} />
              <View style={styles.detailRow}>
                <DetailStat label={t('stats.defenseStats.success')} value={stats.defenseSuccess} />
                <DetailStat label={t('stats.defenseStats.faults')} value={stats.defenseFault} />
              </View>
            </View>
          </Section>
        )}

        {/* Setting detail */}
        {stats.setTotal > 0 && (
          <Section title={t('stats.categories.setting')} right={`${stats.setPerfect + stats.setGood}/${stats.setTotal}`}>
            <View style={styles.catBody}>
              <ProgressBar value={stats.setEfficiency} showLabel={false} />
              <View style={styles.detailRow}>
                <DetailStat label={t('stats.settingStats.perfect')} value={stats.setPerfect} />
                <DetailStat label={t('stats.settingStats.good')} value={stats.setGood} />
                <DetailStat label={t('stats.settingStats.bad')} value={stats.setBad} />
              </View>
            </View>
          </Section>
        )}

        {/* Set progression */}
        {lineData.length >= 2 && (
          <Section title={t('stats.progression.bySet')}>
            <View style={styles.lineChartWrap}>
              <LineChart data={lineData} color={teamColor} height={110} />
            </View>
          </Section>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function DetailStat({ label, value }: { label: string; value: number }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.detailStat}>
      <Text style={styles.detailValue}>{value}</Text>
      <Text style={styles.detailLabel}>{label}</Text>
    </View>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: a.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: a.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: a.backgroundElevated,
  },
  backBtn: { padding: spacing[1] },
  headerInfo: { flex: 1 },
  playerName: { fontSize: font.headline, fontFamily: 'Inter_700Bold', color: a.textPrimary },
  playerMeta: { fontSize: font.label, fontFamily: 'Inter_400Regular', color: a.textSecondary, marginTop: spacing.half },
  scroll: { ...readableWidth, padding: spacing[4], gap: spacing[3], paddingBottom: spacing[10] },
  summaryRow: { flexDirection: 'row', gap: spacing[2] },
  catBody: { padding: spacing[4] },
  detailRow: { flexDirection: 'row', gap: spacing[4], marginTop: spacing[2], flexWrap: 'wrap' },
  detailStat: { alignItems: 'center', minWidth: 44 },
  detailValue: { fontSize: font.headline, fontFamily: 'Inter_700Bold', color: a.textPrimary },
  detailLabel: { fontSize: font.caption, fontFamily: 'Inter_500Medium', color: a.textMuted, marginTop: spacing.half },
  radarWrap: { alignItems: 'center', paddingVertical: spacing[3] },
  lineChartWrap: { paddingHorizontal: spacing[1], paddingVertical: spacing[2] },
  emptyText: { color: a.textMuted, fontFamily: 'Inter_400Regular', textAlign: 'center', padding: spacing[5] },
});
