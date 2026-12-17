/**
 * Card used by the stats screens (match summary, match stats, player stats,
 * career): a titled block on the surface colour (docs/plans/1.3.md §1.4 n°6).
 */
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from './Text';
import { font } from '../../theme/typography';
import { radius, spacing } from '../../theme/tokens';
import { useThemedStyles, type AppTheme } from '../../theme/useAppTheme';

export interface SectionProps {
  /** Shown in small capitals at the top; omit for a plain card (empty states) */
  title?: string;
  /** Value or element on the right of the title (count, legend) */
  right?: ReactNode;
  /** One line of explanation under the title */
  hint?: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function Section({ title, right, hint, children, style }: SectionProps) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.card, style]}>
      {title !== undefined && (
        <View style={styles.header}>
          <Text style={styles.title} accessibilityRole="header" numberOfLines={2}>{title}</Text>
          {typeof right === 'string' ? <Text style={styles.rightText}>{right}</Text> : right}
        </View>
      )}
      {hint !== undefined && <Text style={styles.hint}>{hint}</Text>}
      {children}
    </View>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  card: {
    backgroundColor: a.backgroundSurface,
    borderRadius: radius[4],
    borderWidth: 1,
    borderColor: a.backgroundElevated,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing[2],
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: a.backgroundElevated,
  },
  title: {
    flexShrink: 1,
    fontSize: font.caption,
    fontFamily: 'Inter_700Bold',
    color: a.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  rightText: { fontSize: font.label, fontFamily: 'Inter_700Bold', color: a.textPrimary },
  hint: {
    fontSize: font.caption,
    fontFamily: 'Inter_400Regular',
    color: a.textMuted,
    paddingHorizontal: spacing[4],
    paddingTop: spacing[2],
  },
});
