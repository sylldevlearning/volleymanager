import { useState, useCallback, useMemo } from 'react';
import { Alert, FlatList, ScrollView, StyleSheet, View, Pressable, RefreshControl } from 'react-native';
import { Text } from '../../src/components/ui/Text';
import { SampleBadge } from '../../src/components/ui/SampleBadge';
import { useRouter, useFocusEffect, type ImperativeRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { formatDate } from '../../src/i18n/format';
import { Plus, Calendar } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getAllMatches, deleteMatch } from '../../src/services/matchService';
import { ADMOB_IDS } from '../../src/utils/constants';
import { getAllTeams } from '../../src/services/teamService';
import type { Match } from '../../src/models/match';
import type { Team } from '../../src/models/team';
import { useResponsive } from '../../src/hooks/useResponsive';
import { InfoTooltip } from '../../src/components/ui/InfoTooltip';
import { AdBanner } from '../../src/components/ads/AdBanner';
import { useThemedStyles, useAppTheme, type AppTheme } from '../../src/theme/useAppTheme';
import { font } from '../../src/theme/typography';
import { spacing, radius, readableWidth, SCREEN_EDGES } from '../../src/theme/tokens';

type StatusFilter = 'all' | 'live' | 'finished';

const FORMAT_LABELS: Record<Match['format'], string> = {
  indoor_6v6: 'match.indoor6v6',
  indoor_4v4: 'match.indoor4v4',
  indoor_3v3: 'match.indoor3v3',
  beach_2v2: 'match.beach2v2',
};

export default function MatchesScreen() {
  const colors = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const { t } = useTranslation();
  const router = useRouter();
  const [matches, setMatches] = useState<Match[]>([]);
  const [teams, setTeams] = useState<Record<string, Team>>({});
  const [refreshing, setRefreshing] = useState(false);
  const [filterStatus, setFilterStatus] = useState<StatusFilter>('all');
  const [filterTeamId, setFilterTeamId] = useState<string | null>(null);
  const { isTablet } = useResponsive();

  const load = useCallback(async () => {
    const [allMatches, allTeams] = await Promise.all([getAllMatches(), getAllTeams()]);
    setMatches(allMatches);
    const teamMap: Record<string, Team> = {};
    allTeams.forEach((t) => (teamMap[t.id] = t));
    setTeams(teamMap);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const matchTeams = useMemo(() => {
    const ids = new Set<string>();
    matches.forEach((m) => { ids.add(m.teamHomeId); ids.add(m.teamAwayId); });
    return Array.from(ids)
      .map((id) => teams[id])
      .filter((t): t is Team => Boolean(t));
  }, [matches, teams]);

  const filteredMatches = useMemo(() => {
    let result = matches;
    if (filterStatus !== 'all') {
      result = result.filter((m) => m.status === filterStatus);
    }
    if (filterTeamId !== null) {
      result = result.filter(
        (m) => m.teamHomeId === filterTeamId || m.teamAwayId === filterTeamId
      );
    }
    return result;
  }, [matches, filterStatus, filterTeamId]);

  const handleDelete = useCallback((matchId: string) => {
    Alert.alert(
      t('match.delete'),
      `${t('match.deleteConfirm')}\n${t('match.irreversible')}`,
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: async () => {
            await deleteMatch(matchId);
            load();
          },
        },
      ]
    );
  }, [t, load]);

  const STATUS_FILTERS: { key: StatusFilter; label: string }[] = [
    { key: 'all', label: t('history.statusAll') },
    { key: 'live', label: t('match.status.live') },
    { key: 'finished', label: t('match.status.finished') },
  ];

  return (
    <SafeAreaView style={styles.container} edges={SCREEN_EDGES}>
      {/* Filter bar */}
      <View style={styles.filterBarRow}>
        <View style={styles.filterBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {STATUS_FILTERS.map(({ key, label }) => (
            <Pressable
              key={key}
              style={[styles.chip, filterStatus === key && styles.chipActive]}
              onPress={() => setFilterStatus(key)}
            >
              <Text style={[styles.chipText, filterStatus === key && styles.chipTextActive]}>
                {label}
              </Text>
            </Pressable>
          ))}

          {matchTeams.length > 0 && <View style={styles.chipDivider} />}

          <Pressable
            style={[styles.chip, filterTeamId === null && styles.chipTeamActive]}
            onPress={() => setFilterTeamId(null)}
          >
            <Text style={[styles.chipText, filterTeamId === null && styles.chipTextActive]}>
              {t('history.allTeams')}
            </Text>
          </Pressable>

          {matchTeams.map((team) => (
            <Pressable
              key={team.id}
              style={[styles.chip, filterTeamId === team.id && styles.chipActive]}
              onPress={() => setFilterTeamId(filterTeamId === team.id ? null : team.id)}
            >
              <View style={[styles.teamDot, { backgroundColor: team.color }]} />
              <Text style={[styles.chipText, filterTeamId === team.id && styles.chipTextActive]}>
                {team.name}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
        </View>
        <InfoTooltip textKey="help.history" />
      </View>

      <FlatList
        data={filteredMatches}
        keyExtractor={(item) => item.id}
        numColumns={isTablet ? 2 : 1}
        key={isTablet ? 'tablet' : 'phone'}
        contentContainerStyle={styles.list}
        columnWrapperStyle={isTablet ? styles.columnWrapper : undefined}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={colors.color}
          />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Calendar size={48} color={colors.textMuted} strokeWidth={1} />
            <Text style={styles.emptyTitle}>{t('history.noMatches')}</Text>
            <Text style={styles.emptyDesc}>{t('history.noMatchesDesc')}</Text>
          </View>
        }
        renderItem={({ item }) => (
          <MatchCard
            match={item}
            homeTeam={teams[item.teamHomeId]}
            awayTeam={teams[item.teamAwayId]}
            router={router}
            onPress={() => {
              if (item.status === 'finished') {
                router.push(`/match/${item.id}/summary`);
              } else {
                router.push(`/match/${item.id}/referee`);
              }
            }}
            onDelete={() => handleDelete(item.id)}
          />
        )}
      />

      <AdBanner unitId={ADMOB_IDS.BANNER_HISTORY} />
      <Pressable
        style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
        onPress={() => router.push('/match/new')}
        accessibilityLabel={t('match.new')}
        accessibilityRole="button"
      >
        <Plus size={26} color={colors.onFill} />
      </Pressable>
    </SafeAreaView>
  );
}

function MatchCard({
  match,
  homeTeam,
  awayTeam,
  router,
  onPress,
  onDelete,
}: {
  match: Match;
  homeTeam?: Team;
  awayTeam?: Team;
  router: ImperativeRouter;
  onPress: () => void;
  onDelete: () => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const { t, i18n } = useTranslation();
  const date = formatDate(match.date, i18n.language);
  const isLive = match.status === 'live';
  const isFinished = match.status === 'finished';
  const showCoach = !isFinished;
  const showStats = isLive || isFinished;

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={onPress}
      onLongPress={onDelete}
      delayLongPress={500}
      accessibilityRole="button"
    >
      <View style={styles.cardHeader}>
        <Text style={styles.cardDate}>{date}</Text>
        {match.isSample && <SampleBadge />}
        {isLive && (
          <View style={styles.liveBadge}>
            <Text style={styles.liveBadgeText}>LIVE</Text>
          </View>
        )}
        <Text style={styles.cardFormat}>
          {t(FORMAT_LABELS[match.format])}
        </Text>
      </View>
      <View style={styles.cardTeams}>
        <View style={styles.cardTeamLeft}>
          {homeTeam && <View style={[styles.teamColorBar, { backgroundColor: homeTeam.color }]} />}
          <Text style={styles.teamName} numberOfLines={1}>
            {homeTeam?.name ?? '—'}
          </Text>
        </View>
        <Text style={styles.vs}>{t('history.vs')}</Text>
        <View style={styles.cardTeamRight}>
          <Text style={[styles.teamName, styles.teamNameAway]} numberOfLines={1}>
            {awayTeam?.name ?? '—'}
          </Text>
          {awayTeam && (
            <View style={[styles.teamColorBar, { backgroundColor: awayTeam.color }]} />
          )}
        </View>
      </View>

      {/* Secondary action buttons */}
      {(showCoach || showStats) && (
        <View style={styles.cardActions}>
          {showCoach && (
            <Pressable
              style={styles.actionBtn}
              onPress={() => router.push(`/match/${match.id}/coach` as never)}
              accessibilityRole="button"
              accessibilityLabel={t('match.coach')}
            >
              <Text style={styles.actionBtnText}>{t('match.coach')}</Text>
            </Pressable>
          )}
          {showStats && (
            <Pressable
              style={styles.actionBtn}
              onPress={() => router.push(`/match/${match.id}/stats` as never)}
              accessibilityRole="button"
              accessibilityLabel={t('match.stats')}
            >
              <Text style={styles.actionBtnText}>{t('match.stats')}</Text>
            </Pressable>
          )}
        </View>
      )}
    </Pressable>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: a.background },

  filterBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: a.backgroundElevated,
    backgroundColor: a.backgroundSurface,
    paddingRight: spacing[3],
  },
  filterBar: {
    flex: 1,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[3],
    gap: spacing[1],
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    borderRadius: radius[5],
    backgroundColor: a.backgroundElevated,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  chipActive: {
    backgroundColor: a.muted,
    borderColor: a.color + '60',
  },
  chipTeamActive: {
    backgroundColor: a.backgroundHover,
    borderColor: a.backgroundElevated,
  },
  chipText: {
    fontSize: font.label,
    fontFamily: 'Inter_500Medium',
    color: a.textSecondary,
  },
  chipTextActive: { color: a.color },
  chipDivider: {
    width: 1,
    height: 20,
    backgroundColor: a.backgroundElevated,
    marginHorizontal: spacing.half,
  },
  teamDot: { width: 7, height: 7, borderRadius: 3.5 },

  list: { ...readableWidth, padding: spacing[4], gap: spacing[3], paddingBottom: spacing[20] },
  columnWrapper: { gap: spacing[3] },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: spacing[20],
    gap: spacing[3],
  },
  emptyTitle: { fontSize: font.headline, fontFamily: 'Inter_600SemiBold', color: a.textSecondary },
  emptyDesc: { fontSize: font.body, fontFamily: 'Inter_400Regular', color: a.textMuted },
  card: {
    backgroundColor: a.backgroundSurface,
    borderRadius: radius[4],
    padding: spacing[4],
    borderWidth: 1,
    borderColor: a.backgroundElevated,
  },
  cardPressed: { opacity: 0.8 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], marginBottom: spacing[2] },
  cardDate: { fontSize: font.label, fontFamily: 'Inter_400Regular', color: a.textMuted, flex: 1 },
  cardFormat: { fontSize: font.caption, fontFamily: 'Inter_500Medium', color: a.textSecondary },
  liveBadge: {
    backgroundColor: a.color + '30',
    paddingHorizontal: spacing[2],
    paddingVertical: spacing.half,
    borderRadius: radius[1],
  },
  liveBadgeText: { fontSize: font.caption, fontFamily: 'Inter_700Bold', color: a.color },
  cardTeams: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  cardTeamLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing[1] },
  cardTeamRight: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: spacing[1] },
  teamColorBar: { width: 3, height: 18, borderRadius: radius[1] },
  teamName: {
    flex: 1,
    fontSize: font.headline,
    fontFamily: 'Inter_600SemiBold',
    color: a.textPrimary,
  },
  teamNameAway: { textAlign: 'right' },
  vs: { fontSize: font.label, fontFamily: 'Inter_500Medium', color: a.textMuted },
  cardActions: {
    flexDirection: 'row',
    gap: spacing[2],
    marginTop: spacing[3],
    paddingTop: spacing[3],
    borderTopWidth: 1,
    borderTopColor: a.backgroundElevated,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: spacing[2],
    borderRadius: radius[2],
    backgroundColor: a.backgroundElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnText: {
    fontSize: font.label,
    fontFamily: 'Inter_600SemiBold',
    color: a.textSecondary,
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: radius.full,
    backgroundColor: a.fill,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: a.color,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  fabPressed: { opacity: 0.85, transform: [{ scale: 0.95 }] },
});
