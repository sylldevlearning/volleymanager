import { Image, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../src/components/ui/Text';

const BALL_IMG = require('../assets/images/ballon.png');
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Info } from 'lucide-react-native';
import { APP_VERSION, COMPANY } from '../src/utils/constants';
import { useThemedStyles, useAppTheme, type AppTheme } from '../src/theme/useAppTheme';
import { font } from '../src/theme/typography';
import { spacing, radius, readableWidth, SCREEN_EDGES } from '../src/theme/tokens';

export default function AboutScreen() {
  const colors = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const { t } = useTranslation();

  return (
    <SafeAreaView style={styles.container} edges={SCREEN_EDGES}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* App identity */}
        <View style={styles.heroBlock}>
          <Image source={BALL_IMG} style={styles.heroEmoji} resizeMode="contain" />
          <Text style={styles.heroName}>{t('home.title')}</Text>
          <Text style={styles.heroVersion}>{t('about.version')} {APP_VERSION}</Text>
        </View>

        {/* Info rows */}
        <View style={styles.section}>
          <View style={styles.card}>
            <View style={styles.row}>
              <Info size={18} color={colors.textMuted} />
              <Text style={styles.rowLabel}>{t('about.developedBy')}</Text>
              <Text style={styles.rowValue}>{COMPANY}</Text>
            </View>
          </View>

          <Text style={styles.storeHint}>{t('about.contactViaStore')}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: a.background },
  scroll: { paddingBottom: spacing[6] },
  heroBlock: { alignItems: 'center', paddingVertical: spacing[10], gap: spacing[1] },
  heroEmoji: { width: 72, height: 72 },
  heroName: { fontSize: font.display, fontFamily: 'Inter_900Black', color: a.textPrimary, marginTop: spacing[2] },
  heroVersion: { fontSize: font.body, fontFamily: 'Inter_400Regular', color: a.textMuted },
  section: { ...readableWidth, paddingHorizontal: spacing[4], gap: spacing[4] },
  card: {
    backgroundColor: a.backgroundSurface,
    borderRadius: radius[4],
    borderWidth: 1,
    borderColor: a.backgroundElevated,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], padding: spacing[4] },
  rowLabel: { flex: 1, fontSize: font.body, fontFamily: 'Inter_400Regular', color: a.textPrimary },
  rowValue: { fontSize: font.body, fontFamily: 'Inter_500Medium', color: a.textSecondary },
  storeHint: {
    fontSize: font.label,
    fontFamily: 'Inter_400Regular',
    color: a.textMuted,
    textAlign: 'center',
    lineHeight: 18,
  },
});
