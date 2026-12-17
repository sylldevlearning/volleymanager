import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '../ui/Text';
import { useThemedStyles, type AppTheme } from '../../theme/useAppTheme';
import { font } from '../../theme/typography';
import { spacing, radius } from '../../theme/tokens';

interface TopPerformerCardProps {
  category: string;
  playerName: string;
  playerNumber: number;
  value: string;
}

export function TopPerformerCard({
  category,
  playerName,
  playerNumber,
  value,
}: TopPerformerCardProps) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.row}>
      <View style={styles.badge}>
        <Text style={styles.badgeText}>#{playerNumber}</Text>
      </View>
      <View style={styles.info}>
        <Text style={styles.category}>{category}</Text>
        <Text style={styles.name} numberOfLines={1}>{playerName}</Text>
      </View>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing[3],
    paddingHorizontal: spacing[4],
    gap: spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: a.backgroundElevated,
  },
  badge: {
    width: 40,
    height: 40,
    borderRadius: radius[5],
    backgroundColor: a.backgroundElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: font.label,
    fontFamily: 'Inter_700Bold',
    color: a.textPrimary,
  },
  info: { flex: 1 },
  category: {
    fontSize: font.caption,
    fontFamily: 'Inter_600SemiBold',
    color: a.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  name: {
    fontSize: font.body,
    fontFamily: 'Inter_600SemiBold',
    color: a.textPrimary,
    marginTop: 0,
  },
  value: {
    fontSize: font.headline,
    fontFamily: 'Inter_700Bold',
    color: a.warning,
  },
});
