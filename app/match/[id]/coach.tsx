import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../../src/components/ui/Text';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, BarChart2 } from 'lucide-react-native';

import { getMatchById, getSetsForMatch, createSet, updateMatchStatus } from '../../../src/services/matchService';
import { getPlayersByTeam } from '../../../src/services/playerService';
import { getTeamById } from '../../../src/services/teamService';
import { addEvent, getEventsForMatch } from '../../../src/services/eventService';
import { computePlayerStats } from '../../../src/services/statsService';
import type { Match } from '../../../src/models/match';
import type { Player } from '../../../src/models/player';
import type { Team } from '../../../src/models/team';
import type { StatEventType, MatchEvent } from '../../../src/models/event';
import type { PlayerStats } from '../../../src/models/stats';
import { StatButton } from '../../../src/components/stats/StatButton';
import { useResponsive } from '../../../src/hooks/useResponsive';
import { InfoTooltip } from '../../../src/components/ui/InfoTooltip';
import { useThemedStyles, useAppTheme, type AppTheme } from '../../../src/theme/useAppTheme';
import { font } from '../../../src/theme/typography';
import { spacing, radius, readableWidth, SCREEN_EDGES_IMMERSIVE } from '../../../src/theme/tokens';

interface StatAction {
  type: StatEventType;
  label: string;
  emoji: string;
  variant: 'success' | 'error' | 'warning' | 'neutral';
}

const STAT_CATEGORIES: Array<{ title: string; key: string; actions: StatAction[] }> = [
  {
    title: 'Service',
    key: 'serve',
    actions: [
      { type: 'serve_ace', label: 'Ace', emoji: '🎯', variant: 'success' },
      { type: 'serve_fault', label: 'Faute', emoji: '❌', variant: 'error' },
      { type: 'serve_in', label: 'En jeu', emoji: '➡️', variant: 'neutral' },
    ],
  },
  {
    title: 'Attaque',
    key: 'attack',
    actions: [
      { type: 'attack_kill', label: 'Point', emoji: '💥', variant: 'success' },
      { type: 'attack_fault', label: 'Faute', emoji: '❌', variant: 'error' },
      { type: 'attack_defended', label: 'Défendue', emoji: '🛡️', variant: 'warning' },
    ],
  },
  {
    title: 'Block',
    key: 'block',
    actions: [
      { type: 'block_kill', label: 'Point', emoji: '✋', variant: 'success' },
      { type: 'block_touch', label: 'Touche', emoji: '🤚', variant: 'warning' },
      { type: 'block_fault', label: 'Faute', emoji: '❌', variant: 'error' },
    ],
  },
  {
    title: 'Réception',
    key: 'reception',
    actions: [
      { type: 'reception_a', label: 'Parfaite', emoji: '🟢', variant: 'success' },
      { type: 'reception_b', label: 'Positive', emoji: '🟡', variant: 'warning' },
      { type: 'reception_c', label: 'Négative', emoji: '🟠', variant: 'warning' },
      { type: 'reception_d', label: 'Faute', emoji: '🔴', variant: 'error' },
    ],
  },
  {
    title: 'Défense',
    key: 'defense',
    actions: [
      { type: 'defense_success', label: 'Réussie', emoji: '✅', variant: 'success' },
      { type: 'defense_fault', label: 'Faute', emoji: '❌', variant: 'error' },
    ],
  },
  {
    title: 'Passe',
    key: 'set',
    actions: [
      { type: 'set_perfect', label: 'Parfaite', emoji: '⭐', variant: 'success' },
      { type: 'set_good', label: 'Bonne', emoji: '👍', variant: 'neutral' },
      { type: 'set_bad', label: 'Mauvaise', emoji: '👎', variant: 'error' },
    ],
  },
];

export default function CoachScreen() {
  const colors = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();

  const [match, setMatch] = useState<Match | null>(null);
  const [team, setTeam] = useState<Team | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null);
  const [stats, setStats] = useState<PlayerStats[]>([]);
  const [currentSetId, setCurrentSetId] = useState<string>('');
  const [eventsBuffer, setEventsBuffer] = useState<MatchEvent[]>([]);
  const { isSmall, isTablet } = useResponsive();

  useEffect(() => {
    async function load() {
      if (!id) return;
      const m = await getMatchById(id);
      if (!m) return;
      setMatch(m);

      const [tm, p] = await Promise.all([
        getTeamById(m.teamHomeId),
        getPlayersByTeam(m.teamHomeId),
      ]);
      setTeam(tm);
      setPlayers(p);
      if (p.length > 0) setSelectedPlayer(p[0]);

      const [existingEvents, sets] = await Promise.all([
        getEventsForMatch(id),
        getSetsForMatch(id),
      ]);
      setEventsBuffer(existingEvents);
      setStats(computePlayerStats(existingEvents));

      if (sets.length === 0) {
        // Match not yet started via referee mode — auto-create set 1 so coach can record stats
        const newSet = await createSet(m.id, 1);
        await updateMatchStatus(m.id, 'live');
        setCurrentSetId(newSet.id);
      } else {
        const activeSet = sets.find((set) => !set.finishedAt) ?? sets[sets.length - 1];
        if (activeSet) setCurrentSetId(activeSet.id);
      }
    }
    load();
  }, [id]);

  const handleStat = useCallback(async (action: StatAction) => {
    if (!match || !selectedPlayer || !currentSetId) return;

    const newEvent = await addEvent({
      matchId: match.id,
      setId: currentSetId,
      eventType: action.type,
      playerId: selectedPlayer.id,
      teamId: match.teamHomeId,
      details: {},
    });

    setEventsBuffer((prev) => {
      const updated = [...prev, newEvent];
      setStats(computePlayerStats(updated));
      return updated;
    });
  }, [match, selectedPlayer, currentSetId]);

  const getPlayerStats = (playerId: string): PlayerStats | undefined =>
    stats.find((s) => s.playerId === playerId);

  if (!match || !team) {
    return (
      <View style={styles.loading}>
        <Text style={styles.loadingText}>{t('common.loading')}</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={SCREEN_EDGES_IMMERSIVE}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} accessibilityRole="button">
          <ArrowLeft size={22} color={colors.textSecondary} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>{team.name}</Text>
          <Text style={styles.headerSubtitle}>{t('stats.title')}</Text>
        </View>
        <Pressable
          onPress={() => router.push(`/match/${id}/stats` as never)}
          style={styles.statsBtn}
          accessibilityRole="button"
          accessibilityLabel={t('stats.matchDashboard')}
        >
          <BarChart2 size={20} color={colors.accentSecondary} />
        </Pressable>
        <InfoTooltip textKey="help.coach" />
      </View>

      {/* Player selector */}
      <FlatList
        horizontal
        data={players}
        keyExtractor={(p) => p.id}
        style={styles.playerStrip}
        contentContainerStyle={styles.playerList}
        showsHorizontalScrollIndicator={false}
        renderItem={({ item }) => {
          const isSelected = selectedPlayer?.id === item.id;
          const isLibero = item.position === 'libero';
          const chipBorder = isLibero ? colors.libero : (isSelected ? colors.color : 'transparent');
          const chipBg = isLibero ? colors.libero + '20' : (isSelected ? colors.muted : colors.backgroundSurface);
          return (
            <Pressable
              style={[styles.playerChip, { borderColor: chipBorder, backgroundColor: chipBg }]}
              onPress={() => setSelectedPlayer(item)}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${item.firstName ?? ''} ${item.lastName ?? ''}`}
            >
              <Text style={[styles.playerChipNum, { color: isLibero ? colors.libero : isSelected ? colors.color : colors.textMuted }]}>
                {isLibero ? '⚡' : ''}#{item.number}
              </Text>
              <Text style={[styles.playerChipName, isSelected && styles.playerChipNameActive]} numberOfLines={1}>
                {item.lastName ?? item.firstName ?? `#${item.number}`}
              </Text>
            </Pressable>
          );
        }}
      />

      {/* Stat categories */}
      <ScrollView contentContainerStyle={[styles.statsScroll, isTablet && styles.statsScrollTablet]}>
        {STAT_CATEGORIES.map((category) => {
          const playerStats = selectedPlayer ? getPlayerStats(selectedPlayer.id) : null;
          return (
            <View key={category.key} style={styles.category}>
              <Text style={styles.categoryTitle}>{category.title}</Text>
              <View style={styles.categoryActions}>
                {category.actions.map((action) => {
                  const count = playerStats
                    ? (playerStats[action.type.replace(/_([a-z])/g, (_, c) => c.toUpperCase()) as keyof PlayerStats] as number) ?? 0
                    : 0;
                  return (
                    <StatButton
                      key={action.type}
                      label={action.label}
                      emoji={action.emoji}
                      variant={action.variant}
                      count={typeof count === 'number' ? count : 0}
                      onPress={() => handleStat(action)}
                    />
                  );
                })}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: a.background },
  loading: { flex: 1, backgroundColor: a.background, alignItems: 'center', justifyContent: 'center' },
  loadingText: { color: a.textSecondary, fontFamily: 'Inter_400Regular' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: a.backgroundElevated,
    gap: spacing[2],
  },
  backBtn: { padding: spacing[1] },
  statsBtn: { padding: spacing[2] },
  headerTitle: { fontSize: font.title, fontFamily: 'Inter_700Bold', color: a.textPrimary },
  headerSubtitle: { fontSize: font.label, fontFamily: 'Inter_400Regular', color: a.textSecondary },
  // A horizontal list grows by default: keep it to the chips' height so the
  // stat buttons get the rest (360 dp in landscape)
  playerStrip: { flexGrow: 0 },
  playerList: { paddingHorizontal: spacing[3], paddingVertical: spacing[3], gap: spacing[2] },
  playerChip: {
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2],
    borderRadius: radius[5],
    backgroundColor: a.backgroundSurface,
    borderWidth: 1,
    borderColor: a.backgroundElevated,
    minWidth: 70,
    alignItems: 'center',
  },
  playerChipActive: { borderColor: a.color, backgroundColor: a.muted },
  playerChipNum: { fontSize: font.label, fontFamily: 'Inter_700Bold', color: a.textMuted },
  playerChipNumActive: { color: a.color },
  playerChipName: { fontSize: font.label, fontFamily: 'Inter_500Medium', color: a.textSecondary },
  playerChipNameActive: { color: a.textPrimary },
  statsScroll: { ...readableWidth, padding: spacing[4], gap: spacing[4] },
  statsScrollTablet: { paddingHorizontal: spacing[8] },
  category: {
    backgroundColor: a.backgroundSurface,
    borderRadius: radius[4],
    padding: spacing[4],
    borderWidth: 1,
    borderColor: a.backgroundElevated,
  },
  categoryTitle: {
    fontSize: font.label,
    fontFamily: 'Inter_700Bold',
    color: a.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: spacing[2],
  },
  categoryActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
});
