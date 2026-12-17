import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, View, Pressable } from 'react-native';
import { Text } from '../../src/components/ui/Text';
import { SampleBadge } from '../../src/components/ui/SampleBadge';
import { useRouter, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Plus, Users, ChevronRight } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getAllTeams } from '../../src/services/teamService';
import { getPlayersByTeam } from '../../src/services/playerService';
import type { Team } from '../../src/models/team';
import { InfoTooltip } from '../../src/components/ui/InfoTooltip';
import { useThemedStyles, useAppTheme, type AppTheme } from '../../src/theme/useAppTheme';
import { font } from '../../src/theme/typography';
import { spacing, radius, readableWidth, SCREEN_EDGES } from '../../src/theme/tokens';

interface TeamWithCount {
  team: Team;
  playerCount: number;
}

export default function TeamsScreen() {
  const colors = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const { t } = useTranslation();
  const router = useRouter();
  const [teams, setTeams] = useState<TeamWithCount[]>([]);

  useFocusEffect(
    useCallback(() => {
      async function load() {
        const allTeams = await getAllTeams();
        const withCounts = await Promise.all(
          allTeams.map(async (team) => {
            const players = await getPlayersByTeam(team.id);
            return { team, playerCount: players.length };
          })
        );
        setTeams(withCounts);
      }
      load();
    }, [])
  );

  return (
    <SafeAreaView style={styles.container} edges={SCREEN_EDGES}>
      <View style={styles.topBar}>
        <InfoTooltip textKey="help.teams" />
      </View>
      <FlatList
        data={teams}
        keyExtractor={(item) => item.team.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Users size={48} color={colors.textMuted} strokeWidth={1} />
            <Text style={styles.emptyTitle}>{t('team.noTeams')}</Text>
            <Text style={styles.emptyDesc}>{t('team.createFirst')}</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
            onPress={() => router.push(`/team/${item.team.id}`)}
            accessibilityRole="button"
            accessibilityLabel={item.team.name}
          >
            <View style={[styles.colorDot, { backgroundColor: item.team.color }]} />
            <View style={styles.cardContent}>
              <Text style={styles.teamName}>{item.team.name}</Text>
              {item.team.isSample && <SampleBadge />}
              <Text style={styles.playerCount}>
                {t('team.playerCount', { count: item.playerCount })}
              </Text>
            </View>
            <ChevronRight size={18} color={colors.textMuted} />
          </Pressable>
        )}
      />
      <Pressable
        style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
        onPress={() => router.push('/team/new')}
        accessibilityLabel={t('team.new')}
        accessibilityRole="button"
      >
        <Plus size={26} color={colors.onFill} />
      </Pressable>
    </SafeAreaView>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: a.background },
  topBar: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: spacing[4], paddingTop: spacing[2] },
  list: { ...readableWidth, padding: spacing[4], gap: spacing[2], paddingBottom: spacing[20] },
  empty: { alignItems: 'center', paddingTop: spacing[20], gap: spacing[3] },
  emptyTitle: { fontSize: font.headline, fontFamily: 'Inter_600SemiBold', color: a.textSecondary },
  emptyDesc: { fontSize: font.body, fontFamily: 'Inter_400Regular', color: a.textMuted },
  card: {
    backgroundColor: a.backgroundSurface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    padding: spacing[4],
    borderRadius: radius[4],
    borderWidth: 1,
    borderColor: a.backgroundElevated,
  },
  cardPressed: { opacity: 0.8 },
  colorDot: { width: 14, height: 14, borderRadius: radius[2] },
  cardContent: { flex: 1 },
  teamName: { fontSize: font.headline, fontFamily: 'Inter_600SemiBold', color: a.textPrimary },
  playerCount: { fontSize: font.label, fontFamily: 'Inter_400Regular', color: a.textSecondary, marginTop: spacing.half },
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
    elevation: 8,
  },
  fabPressed: { opacity: 0.85, transform: [{ scale: 0.95 }] },
});
