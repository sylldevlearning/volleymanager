import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../../src/components/ui/Text';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CircleAlert, TriangleAlert } from 'lucide-react-native';
import { QrScanner } from '../../../src/components/qr/QrScanner';
import { getTournamentBundle, recordTournamentResult, type TournamentBundle } from '../../../src/services/tournamentService';
import { checkResultQr, decodeResultQr, type ResultCheckError, type ResultQr, type ResultQrError } from '../../../src/features/tournament/matchQr';
import { evaluateScore, rulesForStage } from '../../../src/features/tournament/engine/results';
import { matchTitle, scoreErrorText, scoreText } from '../../../src/features/tournament/display';
import { justFinished, resultRoute } from '../../../src/features/tournament/phases';
import { showFinished } from '../../../src/components/tournament/showFinished';
import { onTournamentResultSaved } from '../../../src/features/review/reviewPrompt';
import { useThemedStyles, useAppTheme, type AppTheme } from '../../../src/theme/useAppTheme';
import { font } from '../../../src/theme/typography';
import { spacing, radius, readableWidth, SCREEN_EDGES } from '../../../src/theme/tokens';

/** Organiser: scans the referee's result QR, checks it, then records it like a typed score. */
export default function ScanResultScreen() {
  const colors = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const [bundle, setBundle] = useState<TournamentBundle | null>(null);
  const [result, setResult] = useState<ResultQr | null>(null);
  const [error, setError] = useState<ResultQrError | ResultCheckError | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getTournamentBundle(id).then(setBundle);
  }, [id]);

  const check = useMemo(() => (bundle && result ? checkResultQr(bundle, result) : null), [bundle, result]);
  const shownError = error ?? (check && !check.ok ? check.reason : null);
  const ready = check?.ok ? check : null;
  const rules = bundle && ready ? rulesForStage(bundle.tournament.rules, ready.match.stage) : null;
  const evaluation = ready && rules && result ? evaluateScore(result.sets, rules) : null;

  function handleScan(data: string) {
    const decoded = decodeResultQr(data);
    if (decoded.ok) setResult(decoded.result);
    else setError(decoded.reason);
  }

  function rescan() {
    setResult(null);
    setError(null);
  }

  async function save() {
    if (!bundle || !ready || !result || saving) return;
    setSaving(true);
    try {
      // Same path as a typed score: validation, bracket update, blocked corrections
      const outcome = await recordTournamentResult(id, ready.match.id, { sets: result.sets, forfeitId: null, source: 'qr' });
      if (outcome.ok) {
        const next = resultRoute(id, bundle, outcome.bundle, ready.match.id);
        // Last result of a real tournament: positive moment for the review request
        onTournamentResultSaved(id, bundle.tournament, outcome.bundle.tournament);
        // Teams with nothing left to play can leave: say so first
        showFinished(justFinished(bundle, outcome.bundle), t, () => {
          if (next) router.replace(next);
          else router.back();
        });
        return;
      }
      if (outcome.reason === 'blocked') {
        const titles = outcome.blockedBy
          .map((key) => bundle.matches.find((m) => m.id === key))
          .filter((m) => m !== undefined)
          .map((m) => matchTitle(m!, bundle, t));
        Alert.alert(t('tournament.score.blockedTitle'), t('tournament.score.blockedMessage', { matches: titles.join(', ') }));
      } else if (outcome.reason === 'invalid_score') {
        Alert.alert(t('common.error'), outcome.errors.map((e) => scoreErrorText(e, rules!, t)).join('\n'));
      } else {
        Alert.alert(t('common.error'), t('tournament.score.teamsUnknown'));
      }
    } catch {
      Alert.alert(t('common.error'), t('common.actionFailed'));
    } finally {
      setSaving(false);
    }
  }

  function handleValidate() {
    if (!ready) return;
    if (!ready.alreadyPlayed) {
      save();
      return;
    }
    Alert.alert(
      t('scanResult.replaceTitle'),
      t('scanResult.replaceMessage', { score: scoreText(ready.match, t) ?? '' }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('scanResult.replace'), style: 'destructive', onPress: save },
      ],
    );
  }

  if (!bundle) return <SafeAreaView style={styles.container} edges={SCREEN_EDGES} />;

  if (!result && !error) {
    return (
      <SafeAreaView style={styles.container} edges={SCREEN_EDGES}>
        <QrScanner aim={t('scanResult.aim')} onScan={handleScan} active />
      </SafeAreaView>
    );
  }

  const winner = evaluation?.ok && ready ? (evaluation.summary.winner === 'home' ? ready.home : ready.away) : null;

  return (
    <SafeAreaView style={styles.container} edges={SCREEN_EDGES}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {shownError && (
          <View style={styles.errorBox}>
            <CircleAlert size={22} color={colors.error} />
            <Text style={styles.errorText}>{t(`scanResult.errors.${shownError}`)}</Text>
          </View>
        )}

        {ready && result && (
          <View style={styles.card}>
            <Text style={styles.title}>{matchTitle(ready.match, bundle, t)}</Text>
            <View style={styles.headerRow}>
              <View style={styles.setLabel} />
              {[ready.home, ready.away].map((team) => (
                <View key={team.id} style={styles.teamHead}>
                  <View style={[styles.dot, { backgroundColor: team.color }]} />
                  <Text style={styles.teamName} numberOfLines={2}>{team.name}</Text>
                </View>
              ))}
            </View>
            {result.sets.map(([h, a], i) => (
              <View key={i} style={styles.setRow}>
                <Text style={styles.setLabel}>{t('tournament.score.set', { n: i + 1 })}</Text>
                <Text style={styles.setScore}>{h}</Text>
                <Text style={styles.setScore}>{a}</Text>
              </View>
            ))}
            {winner && <Text style={styles.winner}>{t('tournament.score.winner', { team: winner.name })}</Text>}
            {evaluation && !evaluation.ok && evaluation.errors.map((e, k) => (
              <Text key={k} style={styles.error}>• {scoreErrorText(e, rules!, t)}</Text>
            ))}
          </View>
        )}

        {ready && (ready.sameResult ? (
          <Text style={styles.info}>{t('scanResult.same')}</Text>
        ) : (
          <View style={styles.warning}>
            <TriangleAlert size={20} color={colors.warning} />
            <Text style={styles.warningText}>
              {t('scanResult.checkWarning')}
              {ready.alreadyPlayed ? `\n${t('scanResult.alreadyPlayed', { score: scoreText(ready.match, t) ?? '' })}` : ''}
            </Text>
          </View>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        {ready && !ready.sameResult && evaluation?.ok && (
          <Pressable
            style={({ pressed }) => [styles.primary, pressed && styles.pressed, saving && styles.disabled]}
            onPress={handleValidate}
            disabled={saving}
            accessibilityRole="button"
          >
            {saving
              ? <ActivityIndicator color={colors.onFill} />
              : <Text style={styles.primaryText}>{ready.alreadyPlayed ? t('scanResult.replace') : t('scanResult.validate')}</Text>}
          </Pressable>
        )}
        <Pressable style={({ pressed }) => [styles.secondary, pressed && styles.pressed]} onPress={rescan} accessibilityRole="button">
          <Text style={styles.secondaryText}>{t('scan.rescan')}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: a.background },
  scroll: { ...readableWidth, padding: spacing[4], gap: spacing[4] },
  errorBox: {
    flexDirection: 'row', alignItems: 'flex-start', gap: spacing[2], padding: spacing[4], borderRadius: radius[3],
    backgroundColor: a.muted,
  },
  errorText: { flex: 1, fontSize: font.body, fontFamily: 'Inter_500Medium', color: a.textPrimary, lineHeight: 21 },
  card: {
    padding: spacing[4], borderRadius: radius[4],
    backgroundColor: a.backgroundSurface, borderWidth: 1, borderColor: a.backgroundElevated,
  },
  title: { fontSize: font.headline, fontFamily: 'Inter_700Bold', color: a.textPrimary },
  headerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing[3], marginTop: spacing[4], marginBottom: spacing[2] },
  teamHead: { flex: 1, alignItems: 'center', gap: spacing[1] },
  dot: { width: 14, height: 14, borderRadius: radius[2] },
  teamName: { fontSize: font.body, fontFamily: 'Inter_700Bold', color: a.textPrimary, textAlign: 'center' },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], paddingVertical: spacing[2] },
  setLabel: { width: 52, fontSize: font.body, fontFamily: 'Inter_600SemiBold', color: a.textSecondary },
  setScore: { flex: 1, fontSize: font.title, fontFamily: 'Inter_700Bold', color: a.textPrimary, textAlign: 'center' },
  winner: { fontSize: font.headline, fontFamily: 'Inter_700Bold', color: a.success, marginTop: spacing[3] },
  error: { fontSize: font.body, fontFamily: 'Inter_500Medium', color: a.error, marginTop: spacing[2], lineHeight: 20 },
  warning: {
    flexDirection: 'row', alignItems: 'flex-start', gap: spacing[2], padding: spacing[4], borderRadius: radius[3],
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
  },
  warningText: { flex: 1, fontSize: font.body, fontFamily: 'Inter_600SemiBold', color: a.textPrimary, lineHeight: 21 },
  info: { fontSize: font.body, fontFamily: 'Inter_600SemiBold', color: a.success, textAlign: 'center' },
  footer: { ...readableWidth, padding: spacing[4], gap: spacing[2], borderTopWidth: 1, borderTopColor: a.backgroundElevated },
  primary: { backgroundColor: a.fill, paddingVertical: spacing[4], borderRadius: radius[4], alignItems: 'center' },
  primaryText: { fontSize: font.headline, fontFamily: 'Inter_700Bold', color: a.onFill },
  secondary: { paddingVertical: spacing[4], borderRadius: radius[4], alignItems: 'center', borderWidth: 1, borderColor: a.backgroundElevated },
  secondaryText: { fontSize: font.body, fontFamily: 'Inter_600SemiBold', color: a.textPrimary },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
});
