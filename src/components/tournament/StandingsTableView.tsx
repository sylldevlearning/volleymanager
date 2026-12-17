import { StyleSheet, View } from 'react-native';
import { Text } from '../ui/Text';
import { useTranslation } from 'react-i18next';
import type { StandingsTable } from '../../features/tournament/display';
import { useThemedStyles, type AppTheme } from '../../theme/useAppTheme';
import { font } from '../../theme/typography';
import { spacing, radius } from '../../theme/tokens';

/** A pool / league table: place, team, played, won, lost, points, set and point differences. */
/** `finished`: teams that have finished their tournament, marked "Terminé" */
export function StandingsTableView({ table, finished }: { table: StandingsTable; finished?: Set<string> }) {
  const styles = useThemedStyles(makeStyles);
  const { t } = useTranslation();
  const diff = (n: number) => (n > 0 ? `+${n}` : String(n));
  return (
    <View style={styles.card}>
      <Text style={styles.title}>
        {table.title}
        {!table.complete && <Text style={styles.progress}> · {t('tournament.view.tableInProgress')}</Text>}
      </Text>
      <View style={[styles.row, styles.head]}>
        <Text style={[styles.cell, styles.rank]}>#</Text>
        <Text style={[styles.cell, styles.team, styles.headText]}>{t('tournament.view.colTeam')}</Text>
        <Text style={[styles.cell, styles.num, styles.headText]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{t('tournament.view.colPlayed')}</Text>
        <Text style={[styles.cell, styles.num, styles.headText]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{t('tournament.view.colWon')}</Text>
        <Text style={[styles.cell, styles.num, styles.headText]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{t('tournament.view.colLost')}</Text>
        <Text style={[styles.cell, styles.num, styles.headText]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{t('tournament.view.colPoints')}</Text>
        <Text style={[styles.cell, styles.wide, styles.headText]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{t('tournament.view.colSets')}</Text>
        <Text style={[styles.cell, styles.wide, styles.headText]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{t('tournament.view.colDiff')}</Text>
      </View>
      {table.rows.map((r) => (
        <View key={r.teamId} style={styles.row}>
          <Text style={[styles.cell, styles.rank]}>{r.rank}</Text>
          <View style={[styles.team, styles.teamCell]}>
            <Text style={styles.teamName} numberOfLines={1}>{r.name}</Text>
            {finished?.has(r.teamId) && <Text style={styles.badge}>{t('tournament.finished.badge')}</Text>}
          </View>
          <Text style={[styles.cell, styles.num]}>{r.played}</Text>
          <Text style={[styles.cell, styles.num]}>{r.won}</Text>
          <Text style={[styles.cell, styles.num]}>{r.lost}</Text>
          <Text style={[styles.cell, styles.num, styles.points]}>{r.points}</Text>
          <Text style={[styles.cell, styles.wide]}>{diff(r.setsWon - r.setsLost)}</Text>
          <Text style={[styles.cell, styles.wide]}>{diff(r.pointsWon - r.pointsLost)}</Text>
        </View>
      ))}
    </View>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  card: {
    backgroundColor: a.backgroundSurface, borderRadius: radius[4], borderWidth: 1,
    borderColor: a.backgroundElevated, padding: spacing[3], gap: spacing.half,
  },
  title: { fontSize: font.body, fontFamily: 'Inter_700Bold', color: a.textPrimary, marginBottom: spacing[1] },
  progress: { fontSize: font.label, fontFamily: 'Inter_400Regular', color: a.textSecondary },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing[2], borderTopWidth: 1, borderTopColor: a.backgroundElevated },
  head: { borderTopWidth: 0 },
  headText: { color: a.textSecondary, fontFamily: 'Inter_600SemiBold', fontSize: font.label },
  cell: { fontSize: font.label, fontFamily: 'Inter_500Medium', color: a.textPrimary, textAlign: 'center' },
  rank: { width: 22, color: a.textSecondary },
  team: { flex: 1, textAlign: 'left', paddingHorizontal: spacing[1] },
  teamCell: { flexDirection: 'row', alignItems: 'center', gap: spacing[1] },
  teamName: { flexShrink: 1, fontSize: font.label, fontFamily: 'Inter_500Medium', color: a.textPrimary },
  badge: {
    fontSize: font.caption, fontFamily: 'Inter_600SemiBold', color: a.success, overflow: 'hidden',
    paddingHorizontal: spacing[1], paddingVertical: spacing.half, borderRadius: radius[2], backgroundColor: 'rgba(46, 160, 67, 0.15)',
  },
  num: { width: 26 },
  wide: { width: 40 },
  points: { fontFamily: 'Inter_700Bold' },
});
