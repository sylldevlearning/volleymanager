import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '../ui/Text';
import { useThemedStyles, useAppTheme, type AppTheme } from '../../theme/useAppTheme';
import { font } from '../../theme/typography';
import { spacing, radius } from '../../theme/tokens';

interface StatCardProps {
  label: string;
  value: string | number;
  suffix?: string;
  accent?: string;
}

export function StatCard({ label, value, suffix = '', accent }: StatCardProps) {
  const colors = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.card}>
      <Text style={[styles.value, { color: accent ?? colors.textPrimary }]}>
        {value}{suffix}
      </Text>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: a.backgroundElevated,
    borderRadius: radius[3],
    padding: spacing[3],
    alignItems: 'center',
    gap: spacing[1],
    minWidth: 64,
  },
  value: {
    fontSize: font.title,
    fontFamily: 'Inter_700Bold',
  },
  label: {
    fontSize: font.caption,
    fontFamily: 'Inter_500Medium',
    color: a.textMuted,
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
});
