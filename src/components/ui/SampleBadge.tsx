import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from './Text';
import { useThemedStyles, type AppTheme } from '../../theme/useAppTheme';
import { font } from '../../theme/typography';
import { spacing, radius } from '../../theme/tokens';

/** « Exemple »: marks sample teams, matches and tournaments. */
export function SampleBadge() {
  const styles = useThemedStyles(makeStyles);
  const { t } = useTranslation();
  return (
    <View style={styles.badge} accessibilityLabel={t('sample.badge')}>
      <Text style={styles.text} numberOfLines={1}>{t('sample.badge')}</Text>
    </View>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderRadius: radius[2],
    borderWidth: 1,
    borderColor: a.accentSecondary + '66',
    backgroundColor: a.accentSecondary + '1A',
    paddingHorizontal: spacing[2],
    paddingVertical: spacing.half,
  },
  text: { fontSize: font.caption, fontFamily: 'Inter_600SemiBold', color: a.accentSecondary, textTransform: 'uppercase', letterSpacing: 0.4 },
});
