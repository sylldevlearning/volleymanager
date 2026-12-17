import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../../../src/components/ui/Text';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronRight, CircleCheck } from 'lucide-react-native';
import { getTournamentBundle, type TournamentBundle } from '../../../../src/services/tournamentService';
import { roundSummary } from '../../../../src/features/tournament/phases';
import { useThemedStyles, useAppTheme, type AppTheme } from '../../../../src/theme/useAppTheme';
import { font } from '../../../../src/theme/typography';
import { spacing, radius, readableWidth, SCREEN_EDGES } from '../../../../src/theme/tokens';

/**
 * "Tour N terminé": ranking of the mixing round and the pools of the next one.
 * Rebuilt from the results each time it is shown, so a correction is reflected.
 */
export default function TournamentRoundScreen() {
  const colors = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const { id, round } = useLocalSearchParams<{ id: string; round: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const [bundle, setBundle] = useState<TournamentBundle | null>(null);
  const n = Number(round);

  useFocusEffect(useCallback(() => {
    let active = true;
    getTournamentBundle(id).then((b) => { if (active) setBundle(b); });
    return () => { active = false; };
  }, [id]));

  const summary = bundle ? roundSummary(bundle, n, t) : null;
  const inRound = bundle?.matches.filter((m) => m.phase === n) ?? [];
  const done = inRound.filter((m) => m.status === 'validated').length;

  return (
    <SafeAreaView style={styles.container} edges={SCREEN_EDGES}>
      <Stack.Screen options={{ title: summary?.complete ? t('tournament.round.titleDone', { n }) : t('tournament.round.titleLive', { n }) }} />
      {bundle && summary && (
        <ScrollView contentContainerStyle={styles.scroll}>
          {summary.complete ? (
            <View style={styles.banner}>
              <CircleCheck size={22} color={colors.success} />
              <Text style={styles.bannerText}>{t('tournament.round.titleDone', { n })}</Text>
            </View>
          ) : (
            <Text style={styles.hint}>{t('tournament.round.notDone', { done, total: inRound.length })}</Text>
          )}

          {summary.ranking.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{t('tournament.round.ranking', { n })}</Text>
              {summary.ranking.map((r) => (
                <View key={r.teamId} style={styles.row}>
                  <Text style={styles.rank}>{r.rank}</Text>
                  <Text style={styles.name} numberOfLines={1}>{r.name}</Text>
                  <Text style={styles.pool}>{r.pool}</Text>
                </View>
              ))}
            </View>
          )}

          {summary.next?.kind === 'round' && (
            <>
              <Text style={styles.sectionTitle}>{t('tournament.round.nextPools', { n: summary.next.round })}</Text>
              <View style={styles.pools}>
                {summary.next.pools.map((p) => (
                  <View key={p.title} style={styles.poolCard}>
                    <Text style={styles.poolTitle}>{p.title}</Text>
                    {p.teams.map((team) => <Text key={team} style={styles.poolTeam} numberOfLines={1}>{team}</Text>)}
                  </View>
                ))}
              </View>
            </>
          )}

          {summary.next?.kind === 'levels' && (
            <Pressable style={({ pressed }) => [styles.link, pressed && styles.pressed]}
              onPress={() => router.push(`/tournament/${id}/levels`)} accessibilityRole="button">
              <Text style={styles.linkText}>{t('tournament.round.toLevels')}</Text>
              <ChevronRight size={18} color={colors.textPrimary} />
            </Pressable>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: a.background },
  scroll: { ...readableWidth, padding: spacing[4], gap: spacing[3], paddingBottom: spacing[8] },
  banner: {
    flexDirection: 'row', alignItems: 'center', gap: spacing[2], padding: spacing[4], borderRadius: radius[4],
    backgroundColor: 'rgba(46, 160, 67, 0.12)',
  },
  bannerText: { fontSize: font.headline, fontFamily: 'Inter_700Bold', color: a.success },
  hint: { fontSize: font.body, fontFamily: 'Inter_400Regular', color: a.textSecondary, lineHeight: 22 },
  card: {
    backgroundColor: a.backgroundSurface, borderRadius: radius[4], borderWidth: 1,
    borderColor: a.backgroundElevated, padding: spacing[3],
  },
  cardTitle: { fontSize: font.body, fontFamily: 'Inter_700Bold', color: a.textPrimary, marginBottom: spacing[1] },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], paddingVertical: spacing[2], borderTopWidth: 1, borderTopColor: a.backgroundElevated },
  rank: { width: 28, fontSize: font.headline, fontFamily: 'Inter_700Bold', color: a.textPrimary, textAlign: 'center' },
  name: { flex: 1, fontSize: font.headline, fontFamily: 'Inter_500Medium', color: a.textPrimary },
  pool: { fontSize: font.label, fontFamily: 'Inter_500Medium', color: a.textSecondary },
  sectionTitle: { fontSize: font.headline, fontFamily: 'Inter_700Bold', color: a.textPrimary, marginTop: spacing[1] },
  pools: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  poolCard: {
    flexBasis: '47%', flexGrow: 1, padding: spacing[3], borderRadius: radius[3], gap: spacing[1],
    backgroundColor: a.backgroundSurface, borderWidth: 1, borderColor: a.backgroundElevated,
  },
  poolTitle: { fontSize: font.label, fontFamily: 'Inter_700Bold', color: a.textSecondary, textTransform: 'uppercase', marginBottom: spacing.half },
  poolTeam: { fontSize: font.body, fontFamily: 'Inter_500Medium', color: a.textPrimary },
  link: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing[4], borderRadius: radius[4],
    backgroundColor: a.backgroundSurface, borderWidth: 1, borderColor: a.gold,
  },
  linkText: { fontSize: font.headline, fontFamily: 'Inter_700Bold', color: a.textPrimary },
  pressed: { opacity: 0.85 },
});
