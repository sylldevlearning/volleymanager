import { useEffect, useState } from 'react';
import { Alert, FlatList, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '../../../src/components/ui/Text';
import { KeyboardAvoider } from '../../../src/components/ui/KeyboardAvoider';
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getTournamentBundle, renameTournamentTeam } from '../../../src/services/tournamentService';
import type { TournamentTeam } from '../../../src/models/tournament';
import { finishedTeamIds } from '../../../src/features/tournament/phases';
import { useThemedStyles, type AppTheme } from '../../../src/theme/useAppTheme';
import { font } from '../../../src/theme/typography';
import { spacing, radius, readableWidth, SCREEN_EDGES } from '../../../src/theme/tokens';

/** Rename the teams of a tournament — saved when leaving the field. */
export default function TournamentTeamsScreen() {
  const styles = useThemedStyles(makeStyles);
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const [teams, setTeams] = useState<TournamentTeam[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, 'empty' | 'duplicate'>>({});
  const [saved, setSaved] = useState<string | null>(null);
  const [finished, setFinished] = useState<Set<string>>(new Set());

  useEffect(() => {
    getTournamentBundle(id).then((b) => {
      if (!b) return;
      setTeams(b.teams);
      setFinished(finishedTeamIds(b));
      setDrafts(Object.fromEntries(b.teams.map((x) => [x.id, x.name])));
    });
  }, [id]);

  async function save(team: TournamentTeam) {
    const name = drafts[team.id] ?? '';
    if (name.trim() === team.name) {
      setErrors(({ [team.id]: _, ...rest }) => rest);
      return;
    }
    let outcome: Awaited<ReturnType<typeof renameTournamentTeam>>;
    try {
      outcome = await renameTournamentTeam(id, team.id, name);
    } catch {
      Alert.alert(t('common.error'), t('common.actionFailed'));
      return;
    }
    if (outcome.ok) {
      setTeams((list) => list.map((x) => (x.id === team.id ? { ...x, name: name.trim() } : x)));
      setErrors(({ [team.id]: _, ...rest }) => rest);
      setSaved(team.id);
    } else {
      setErrors((e) => ({ ...e, [team.id]: outcome.reason }));
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={SCREEN_EDGES}>
      <KeyboardAvoider>
      <FlatList
        data={teams}
        keyExtractor={(x) => x.id}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={<Text style={styles.hint}>{t('tournament.teamsScreen.hint')}</Text>}
        renderItem={({ item }) => (
          <View style={[styles.row, errors[item.id] && styles.rowError]}>
            <View style={styles.line}>
              <View style={[styles.dot, { backgroundColor: item.color }]} />
              <TextInput
                style={styles.input}
                value={drafts[item.id] ?? ''}
                onChangeText={(text) => { setDrafts((d) => ({ ...d, [item.id]: text })); setSaved(null); }}
                onEndEditing={() => save(item)}
                onSubmitEditing={() => save(item)}
                returnKeyType="done"
                maxLength={40}
              />
              {finished.has(item.id) && <Text style={styles.badge}>{t('tournament.finished.badge')}</Text>}
            </View>
            {errors[item.id] === 'empty' && <Text style={styles.error}>{t('tournament.teamsScreen.empty')}</Text>}
            {errors[item.id] === 'duplicate' && <Text style={styles.error}>{t('tournament.teamsScreen.duplicate')}</Text>}
            {saved === item.id && !errors[item.id] && <Text style={styles.saved}>{t('tournament.teamsScreen.saved')}</Text>}
          </View>
        )}
      />
      </KeyboardAvoider>
    </SafeAreaView>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: a.background },
  list: { ...readableWidth, padding: spacing[4], gap: spacing[2] },
  hint: { fontSize: font.body, fontFamily: 'Inter_400Regular', color: a.textSecondary, lineHeight: 20, marginBottom: spacing[2] },
  row: { padding: spacing[2], borderRadius: radius[3], borderWidth: 1, borderColor: a.backgroundElevated, backgroundColor: a.backgroundSurface, gap: spacing[1] },
  rowError: { borderColor: a.error },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  dot: { width: 14, height: 14, borderRadius: radius[2] },
  badge: {
    fontSize: font.caption, fontFamily: 'Inter_600SemiBold', color: a.success, overflow: 'hidden',
    paddingHorizontal: spacing[2], paddingVertical: spacing.half, borderRadius: radius[2], backgroundColor: 'rgba(46, 160, 67, 0.15)',
  },
  input: { flex: 1, fontSize: font.body, fontFamily: 'Inter_500Medium', color: a.textPrimary, paddingVertical: spacing[2] },
  error: { fontSize: font.label, fontFamily: 'Inter_500Medium', color: a.error, marginLeft: spacing[6] },
  saved: { fontSize: font.label, fontFamily: 'Inter_500Medium', color: a.success, marginLeft: spacing[6] },
});
