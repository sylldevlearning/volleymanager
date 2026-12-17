import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from '../../../../src/components/ui/Text';
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';
import { getTournamentBundle, type TournamentBundle } from '../../../../src/services/tournamentService';
import { matchTitle } from '../../../../src/features/tournament/display';
import { encodeMatchQr, matchQrOf } from '../../../../src/features/tournament/matchQr';
import { palette, spacing, radius, readableWidth, SCREEN_EDGES } from '../../../../src/theme/tokens';
import { useThemedStyles, type AppTheme } from '../../../../src/theme/useAppTheme';
import { font } from '../../../../src/theme/typography';

/** Organiser: QR of an upcoming match, scanned by the referee to open a filled quick match. */
export default function TournamentMatchQrScreen() {
  const styles = useThemedStyles(makeStyles);
  const { id, matchId } = useLocalSearchParams<{ id: string; matchId: string }>();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const [bundle, setBundle] = useState<TournamentBundle | null>(null);

  useEffect(() => {
    getTournamentBundle(id).then(setBundle);
  }, [id]);

  const match = bundle?.matches.find((m) => m.id === matchId) ?? null;
  const qr = bundle && match ? matchQrOf(bundle, match) : null;
  if (!bundle || !match || !qr) return <SafeAreaView style={styles.container} edges={SCREEN_EDGES} />;

  const r = qr.rules;
  const size = Math.min(width - 80, 320);

  return (
    <SafeAreaView style={styles.container} edges={SCREEN_EDGES}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>{matchTitle(match, bundle, t)}</Text>
        <View style={styles.teams}>
          {[qr.home, qr.away].map((team, i) => (
            <View key={i} style={styles.teamRow}>
              <View style={[styles.dot, { backgroundColor: team.color }]} />
              <Text style={styles.teamName} numberOfLines={2}>{team.name}</Text>
            </View>
          ))}
        </View>
        <Text style={styles.meta}>
          {t(`tournament.gameType.${qr.format}`)} · {t('tournament.score.rules', { sets: r.setsToWin, points: r.pointsPerSet })}
          {r.setsToWin > 1 && r.tieBreak ? t('tournament.score.rulesTieBreak', { points: r.pointsLastSet }) : ''}
          {t('tournament.qr.lead', { margin: r.winMargin })}
        </Text>

        {/* White background and margin: readable by the camera even on a dark screen */}
        <View style={styles.qrBox}>
          <QRCode value={encodeMatchQr(qr)} size={size} color={palette.black} backgroundColor={palette.white} ecl="M" />
        </View>
        <Text style={styles.scanWith}>{t('tournament.qr.scanWith')}</Text>
        <Text style={styles.hint}>{t('tournament.qr.hint')}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: a.background },
  scroll: { ...readableWidth, padding: spacing[4], paddingBottom: spacing[8], alignItems: 'center' },
  title: { fontSize: font.title, fontFamily: 'Inter_700Bold', color: a.textPrimary, textAlign: 'center' },
  teams: { marginTop: spacing[3], gap: spacing[1], alignSelf: 'stretch' },
  teamRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing[2] },
  dot: { width: 14, height: 14, borderRadius: radius[2] },
  teamName: { flexShrink: 1, fontSize: font.headline, fontFamily: 'Inter_600SemiBold', color: a.textPrimary },
  meta: { fontSize: font.body, fontFamily: 'Inter_400Regular', color: a.textSecondary, marginTop: spacing[2], textAlign: 'center' },
  qrBox: { marginTop: spacing[5], padding: spacing[5], borderRadius: radius[4], backgroundColor: palette.white },
  scanWith: { fontSize: font.headline, fontFamily: 'Inter_700Bold', color: a.textPrimary, marginTop: spacing[4], textAlign: 'center' },
  hint: { fontSize: font.body, fontFamily: 'Inter_400Regular', color: a.textSecondary, marginTop: spacing[2], lineHeight: 20, textAlign: 'center' },
});
