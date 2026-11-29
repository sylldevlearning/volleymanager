import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View, Pressable, ActivityIndicator } from 'react-native';
import { Text } from '../../../src/components/ui/Text';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { formatDate } from '../../../src/i18n/format';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';

import { getPlayerCareerStats, type PlayerCareerStats } from '../../../src/services/statsService';
import { RadarChart } from '../../../src/components/stats/RadarChart';
import { LineChart } from '../../../src/components/charts/LineChart';
import { StatCard } from '../../../src/components/charts/StatCard';
import { useThemedStyles, useAppTheme, type AppTheme } from '../../../src/theme/useAppTheme';
import { font } from '../../../src/theme/typography';
import { spacing, radius } from '../../../src/theme/tokens';

type EvolutionKey = 'attack' | 'reception' | 'serve' | 'defense';

export default function PlayerCareerScreen() {
  const colors = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const { id: playerId } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const router = useRouter();

  const [career, setCareer] = useState<PlayerCareerStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeKey, setActiveKey] = useState<EvolutionKey>('attack');

  useEffect(() => {
    async function load() {
      if (!playerId) return;
      try {
        const c = await getPlayerCareerStats(playerId);
        setCareer(c);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [playerId]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.color} />
      </View>
    );
  }

  if (!career || career.matchCount === 0) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backBtn} accessibilityRole="button">
            <ArrowLeft size={22} color={colors.textSecondary} />
          </Pressable>
          <Text style={styles.headerTitle}>{career?.playerName ?? t('stats.career.title')}</Text>
        </View>
        <View style={styles.center}>
          <Text style={styles.emptyText}>{t('stats.noMatches')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const avg = career.averages;

  const radarMetrics = [
    { label: t('stats.categories.attack'), value: avg.attackEfficiency },
    { label: t('stats.categories.serve'), value: avg.serveEfficiency },
    { label: t('stats.categories.block'), value: avg.blockEfficiency },
    { label: t('stats.categories.reception'), value: avg.receptionPositive },
    { label: t('stats.categories.defense'), value: avg.defenseEfficiency },
    { label: t('stats.categories.setting'), value: avg.setEfficiency },
  ];
  const hasRadarData = radarMetrics.some((m) => m.value > 0);

  const evolutionKeys: { key: EvolutionKey; label: string }[] = [
    { key: 'attack', label: t('stats.categories.attack') },
    { key: 'reception', label: t('stats.categories.reception') },
    { key: 'serve', label: t('stats.categories.serve') },
    { key: 'defense', label: t('stats.categories.defense') },
  ];

  function getEvolutionValue(h: PlayerCareerStats['history'][0], key: EvolutionKey): number {
    switch (key) {
      case 'attack': return h.stats.attackEfficiency;
      case 'reception': return h.stats.receptionPositive;
      case 'serve': return h.stats.serveEfficiency;
      case 'defense': return h.stats.defenseEfficiency;
    }
  }

  const lineData = career.history.slice().reverse().map((h) => ({
    label: formatDate(h.date, i18n.language, 'dayMonth'),
    value: getEvolutionValue(h, activeKey),
  }));

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} accessibilityRole="button">
          <ArrowLeft size={22} color={colors.textSecondary} />
        </Pressable>
        <View style={styles.headerInfo}>
          <Text style={styles.headerTitle}>{career.playerName}</Text>
          <Text style={styles.headerSub}>
            {t('stats.career.matchesPlayed', { count: career.matchCount })}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Average summary */}
        <View style={styles.summaryRow}>
          <StatCard label={t('stats.attackStats.kills')} value={avg.attackKill} />
          <StatCard label={t('stats.serveStats.aces')} value={avg.serveAce} />
          <StatCard label={t('stats.summary.plusMinus')} value={avg.plusMinus >= 0 ? `+${avg.plusMinus}` : `${avg.plusMinus}`} />
        </View>

        {/* Radar */}
        {hasRadarData && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('stats.career.averages')}</Text>
            <View style={styles.radarWrap}>
              <RadarChart metrics={radarMetrics} size={200} color={colors.accentSecondary} />
            </View>
          </View>
        )}

        {/* Evolution line chart */}
        {lineData.length >= 2 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('stats.career.evolution')}</Text>
            <View style={styles.toggleRow}>
              {evolutionKeys.map(({ key, label }) => (
                <Pressable
                  key={key}
                  style={[styles.toggleChip, activeKey === key && styles.toggleChipActive]}
                  onPress={() => setActiveKey(key)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: activeKey === key }}
                >
                  <Text style={[styles.toggleLabel, activeKey === key && styles.toggleLabelActive]}>
                    {label}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.lineWrap}>
              <LineChart data={lineData} color={colors.accentSecondary} height={120} />
            </View>
          </View>
        )}

        {/* Records */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('stats.career.records')}</Text>
          <RecordRow
            label={t('stats.career.mostKills')}
            value={career.records.mostKills.value}
            date={career.records.mostKills.matchDate}
          />
          <RecordRow
            label={t('stats.career.mostAces')}
            value={career.records.mostAces.value}
            date={career.records.mostAces.matchDate}
          />
          <RecordRow
            label={t('stats.career.bestEfficiency')}
            value={career.records.bestEfficiency.value}
            suffix="%"
            date={career.records.bestEfficiency.matchDate}
          />
          <RecordRow
            label={t('stats.career.worstMatch')}
            value={career.records.worstEfficiency.value}
            suffix="%"
            date={career.records.worstEfficiency.matchDate}
          />
        </View>

        {/* Match history */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('stats.career.matchHistory')}</Text>
          {career.history.map((h) => (
            <Pressable
              key={h.matchId}
              style={({ pressed }) => [styles.historyRow, pressed && styles.historyRowPressed]}
              onPress={() => router.push(`/match/${h.matchId}/stats` as never)}
              accessibilityRole="button"
            >
              <View style={styles.historyLeft}>
                <Text style={styles.historyDate}>
                  {formatDate(h.date, i18n.language)}
                </Text>
                <Text style={styles.historyOpponent} numberOfLines={1}>
                  vs {h.opponentName}
                </Text>
              </View>
              <View style={styles.historyRight}>
                <Text style={styles.historyPoints}>{h.stats.totalPoints} pts</Text>
                <Text style={styles.historyEff}>{h.stats.attackEfficiency}%</Text>
              </View>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function RecordRow({
  label,
  value,
  suffix = '',
  date,
}: {
  label: string;
  value: number;
  suffix?: string;
  date: string;
}) {
  const styles = useThemedStyles(makeStyles);
  const { i18n } = useTranslation();
  return (
    <View style={styles.recordRow}>
      <Text style={styles.recordLabel}>{label}</Text>
      <View style={styles.recordRight}>
        <Text style={styles.recordValue}>{value}{suffix}</Text>
        {date && (
          <Text style={styles.recordDate}>{formatDate(date, i18n.language)}</Text>
        )}
      </View>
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
  headerTitle: { fontSize: font.headline, fontFamily: 'Inter_700Bold', color: a.textPrimary },
  headerSub: { fontSize: font.label, fontFamily: 'Inter_400Regular', color: a.textSecondary, marginTop: spacing.half },
  scroll: { padding: spacing[4], gap: spacing[3], paddingBottom: spacing[10] },
  summaryRow: { flexDirection: 'row', gap: spacing[2] },
  section: {
    backgroundColor: a.backgroundSurface,
    borderRadius: radius[4],
    borderWidth: 1,
    borderColor: a.backgroundElevated,
    overflow: 'hidden',
  },
  sectionTitle: {
    fontSize: font.caption,
    fontFamily: 'Inter_700Bold',
    color: a.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    padding: spacing[4],
    borderBottomWidth: 1,
    borderBottomColor: a.backgroundElevated,
  },
  radarWrap: { alignItems: 'center', paddingVertical: spacing[3] },
  toggleRow: {
    flexDirection: 'row',
    gap: spacing[1],
    flexWrap: 'wrap',
    padding: spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: a.backgroundElevated,
  },
  toggleChip: {
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[1],
    borderRadius: radius[4],
    backgroundColor: a.backgroundElevated,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  toggleChipActive: {
    borderColor: a.accentSecondary,
    backgroundColor: `${a.accentSecondary}20`,
  },
  toggleLabel: { fontSize: font.label, fontFamily: 'Inter_500Medium', color: a.textSecondary },
  toggleLabelActive: { color: a.accentSecondary },
  lineWrap: { paddingHorizontal: spacing[1], paddingVertical: spacing[2] },
  recordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: a.backgroundElevated,
  },
  recordLabel: { flex: 1, fontSize: font.label, fontFamily: 'Inter_400Regular', color: a.textSecondary },
  recordRight: { alignItems: 'flex-end', gap: spacing.half },
  recordValue: { fontSize: font.headline, fontFamily: 'Inter_700Bold', color: a.textPrimary },
  recordDate: { fontSize: font.caption, fontFamily: 'Inter_400Regular', color: a.textMuted },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: a.backgroundElevated,
  },
  historyRowPressed: { opacity: 0.7 },
  historyLeft: { gap: spacing.half },
  historyDate: { fontSize: font.label, fontFamily: 'Inter_700Bold', color: a.textPrimary },
  historyOpponent: { fontSize: font.label, fontFamily: 'Inter_400Regular', color: a.textSecondary },
  historyRight: { alignItems: 'flex-end', gap: spacing.half },
  historyPoints: { fontSize: font.body, fontFamily: 'Inter_700Bold', color: a.textPrimary },
  historyEff: { fontSize: font.label, fontFamily: 'Inter_500Medium', color: a.textMuted },
  emptyText: { color: a.textMuted, fontFamily: 'Inter_400Regular', textAlign: 'center' },
});
