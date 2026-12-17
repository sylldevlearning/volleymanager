import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../../src/components/ui/Text';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getTournamentBundle, type TournamentBundle } from '../../../src/services/tournamentService';
import { levelsSummary } from '../../../src/features/tournament/phases';
import { palette, spacing, radius, readableWidth, SCREEN_EDGES } from '../../../src/theme/tokens';
import { useThemedStyles, type AppTheme } from '../../../src/theme/useAppTheme';
import { font } from '../../../src/theme/typography';

/**
 * "Répartition des niveaux" at the end of the mixing: one colour per level
 * (gold, silver, bronze), big names to read from a distance. Rebuilt from the
 * results each time it is shown, so a correction is reflected.
 */
export default function TournamentLevelsScreen() {
  const styles = useThemedStyles(makeStyles);
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const [bundle, setBundle] = useState<TournamentBundle | null>(null);

  useFocusEffect(useCallback(() => {
    let active = true;
    getTournamentBundle(id).then((b) => { if (active) setBundle(b); });
    return () => { active = false; };
  }, [id]));

  const levels = bundle ? levelsSummary(bundle, t) : null;

  return (
    <SafeAreaView style={styles.container} edges={SCREEN_EDGES}>
      {bundle && (
        <ScrollView contentContainerStyle={styles.scroll}>
          {!levels && <Text style={styles.hint}>{t('tournament.levels.pending')}</Text>}
          {levels?.map((level) => (
            <View key={level.level} style={[styles.card, { borderColor: level.color }]}>
              <View style={[styles.header, { backgroundColor: level.color }]}>
                <Text style={styles.levelName} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{level.name}</Text>
                <Text style={styles.count}>{t('tournament.levels.count', { count: level.teams.length })}</Text>
              </View>
              {level.teams.map((team, i) => (
                <View key={team} style={styles.row}>
                  <Text style={[styles.place, { color: level.color }]}>{i + 1}</Text>
                  <Text style={styles.team} numberOfLines={1} adjustsFontSizeToFit>{team}</Text>
                </View>
              ))}
            </View>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: a.background },
  scroll: { ...readableWidth, padding: spacing[4], gap: spacing[4], paddingBottom: spacing[8] },
  hint: { fontSize: font.headline, fontFamily: 'Inter_400Regular', color: a.textSecondary, lineHeight: 24, textAlign: 'center', paddingVertical: spacing[10] },
  card: { borderRadius: radius[4], borderWidth: 2, overflow: 'hidden', backgroundColor: a.backgroundSurface },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing[4], paddingVertical: spacing[3] },
  levelName: { fontSize: font.display, fontFamily: 'Inter_900Black', color: palette.ink },
  count: { fontSize: font.body, fontFamily: 'Inter_700Bold', color: palette.ink },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: spacing[3], paddingHorizontal: spacing[4], paddingVertical: spacing[3],
    borderTopWidth: 1, borderTopColor: a.backgroundElevated,
  },
  place: { width: 30, fontSize: font.title, fontFamily: 'Inter_900Black', textAlign: 'center' },
  team: { flex: 1, fontSize: font.title, fontFamily: 'Inter_700Bold', color: a.textPrimary },
});
