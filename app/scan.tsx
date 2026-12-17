import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../src/components/ui/Text';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CircleAlert } from 'lucide-react-native';
import { decodeMatchQr, type MatchQr, type MatchQrError } from '../src/features/tournament/matchQr';
import { createMatchFromQr } from '../src/services/qrMatchService';
import { QrScanner } from '../src/components/qr/QrScanner';
import { useThemedStyles, useAppTheme, type AppTheme } from '../src/theme/useAppTheme';
import { font } from '../src/theme/typography';
import { spacing, radius, SCREEN_EDGES } from '../src/theme/tokens';

/** Referee: reads the "QR du match" of a tournament and opens a filled quick match. */
export default function ScanMatchQrScreen() {
  const colors = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const { t } = useTranslation();
  const router = useRouter();
  const [scanned, setScanned] = useState<MatchQr | null>(null);
  const [error, setError] = useState<MatchQrError | null>(null);
  const [starting, setStarting] = useState(false);

  function handleScan(data: string) {
    const decoded = decodeMatchQr(data);
    if (decoded.ok) setScanned(decoded.qr);
    else setError(decoded.reason);
  }

  function rescan() {
    setScanned(null);
    setError(null);
  }

  async function start() {
    if (!scanned || starting) return;
    setStarting(true);
    try {
      const match = await createMatchFromQr(scanned);
      router.replace(`/match/${match.id}/referee`);
    } catch {
      Alert.alert(t('common.error'), t('common.actionFailed'));
    } finally {
      setStarting(false);
    }
  }

  const r = scanned?.rules;

  return (
    <SafeAreaView style={styles.container} edges={SCREEN_EDGES}>
      {!scanned && !error ? (
        <QrScanner aim={t('scan.aim')} onScan={handleScan} active={!scanned && !error} />
      ) : (
        <View style={[styles.flex, styles.result]}>
          {error && (
            <View style={styles.errorBox}>
              <CircleAlert size={22} color={colors.error} />
              <Text style={styles.errorText}>{t(`scan.errors.${error}`)}</Text>
            </View>
          )}
          {scanned && r && (
            <View style={styles.card}>
              <Text style={styles.format}>{t(`tournament.gameType.${scanned.format}`)}</Text>
              {[scanned.home, scanned.away].map((team, i) => (
                <View key={i} style={styles.teamRow}>
                  <View style={[styles.dot, { backgroundColor: team.color }]} />
                  <Text style={styles.teamName} numberOfLines={2}>{team.name}</Text>
                </View>
              ))}
              <Text style={styles.text}>
                {t('tournament.score.rules', { sets: r.setsToWin, points: r.pointsPerSet })}
                {r.setsToWin > 1 && r.tieBreak ? t('tournament.score.rulesTieBreak', { points: r.pointsLastSet }) : ''}
                {t('tournament.qr.lead', { margin: r.winMargin })}
              </Text>
            </View>
          )}
          <View style={styles.actions}>
            {scanned && (
              <Pressable
                style={({ pressed }) => [styles.primary, pressed && styles.pressed, starting && styles.disabled]}
                onPress={start}
                disabled={starting}
                accessibilityRole="button"
              >
                {starting ? <ActivityIndicator color={colors.onFill} /> : <Text style={styles.primaryText}>{t('scan.start')}</Text>}
              </Pressable>
            )}
            <Pressable style={({ pressed }) => [styles.secondary, pressed && styles.pressed]} onPress={rescan} accessibilityRole="button">
              <Text style={styles.secondaryText}>{t('scan.rescan')}</Text>
            </Pressable>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}


const makeStyles = (a: AppTheme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: a.background },
  flex: { flex: 1 },
  result: { padding: spacing[4], justifyContent: 'center', gap: spacing[4] },
  text: { fontSize: font.body, fontFamily: 'Inter_400Regular', color: a.textSecondary, lineHeight: 20, textAlign: 'center' },
  errorBox: {
    flexDirection: 'row', alignItems: 'flex-start', gap: spacing[2], padding: spacing[4], borderRadius: radius[3],
    backgroundColor: a.muted,
  },
  errorText: { flex: 1, fontSize: font.body, fontFamily: 'Inter_500Medium', color: a.textPrimary, lineHeight: 21 },
  card: {
    padding: spacing[4], borderRadius: radius[4], gap: spacing[3],
    backgroundColor: a.backgroundSurface, borderWidth: 1, borderColor: a.backgroundElevated,
  },
  format: { fontSize: font.label, fontFamily: 'Inter_600SemiBold', color: a.textSecondary, textTransform: 'uppercase' },
  teamRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  dot: { width: 16, height: 16, borderRadius: radius[2] },
  teamName: { flex: 1, fontSize: font.headline, fontFamily: 'Inter_700Bold', color: a.textPrimary },
  actions: { gap: spacing[2] },
  primary: { backgroundColor: a.fill, paddingVertical: spacing[4], paddingHorizontal: spacing[6], borderRadius: radius[4], alignItems: 'center', alignSelf: 'stretch' },
  primaryText: { fontSize: font.headline, fontFamily: 'Inter_700Bold', color: a.onFill },
  secondary: { paddingVertical: spacing[4], borderRadius: radius[4], alignItems: 'center', borderWidth: 1, borderColor: a.backgroundElevated },
  secondaryText: { fontSize: font.body, fontFamily: 'Inter_600SemiBold', color: a.textPrimary },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
});
