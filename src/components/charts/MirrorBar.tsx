import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '../ui/Text';
import { palette, spacing, radius } from '../../theme/tokens';
import { useThemedStyles, type AppTheme } from '../../theme/useAppTheme';
import { font } from '../../theme/typography';

interface MirrorBarProps {
  label: string;
  homeValue: number;  // 0-100
  awayValue: number;  // 0-100
  homeColor?: string;
  awayColor?: string;
}

export function MirrorBar({
  label,
  homeValue,
  awayValue,
  homeColor = palette.teamHome,
  awayColor = palette.teamAway,
}: MirrorBarProps) {
  const styles = useThemedStyles(makeStyles);
  const homeW = `${Math.min(100, homeValue)}%` as `${number}%`;
  const awayW = `${Math.min(100, awayValue)}%` as `${number}%`;

  return (
    <View style={styles.row}>
      {/* Home side */}
      <View style={styles.homeSection}>
        <Text style={[styles.value, { color: homeColor }]}>{homeValue}%</Text>
        <View style={styles.homeTrack}>
          <View style={[styles.homeBar, { width: homeW, backgroundColor: homeColor }]} />
        </View>
      </View>

      {/* Label */}
      <Text style={styles.label} numberOfLines={1}>{label}</Text>

      {/* Away side */}
      <View style={styles.awaySection}>
        <View style={styles.awayTrack}>
          <View style={[styles.awayBar, { width: awayW, backgroundColor: awayColor }]} />
        </View>
        <Text style={[styles.value, { color: awayColor }]}>{awayValue}%</Text>
      </View>
    </View>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing[2],
    paddingHorizontal: spacing[4],
    gap: spacing[2],
  },
  homeSection: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
    justifyContent: 'flex-end',
  },
  awaySection: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
  },
  homeTrack: {
    flex: 1,
    height: 8,
    backgroundColor: a.backgroundElevated,
    borderRadius: radius[1],
    overflow: 'hidden',
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  homeBar: {
    height: '100%',
    borderRadius: radius[1],
  },
  awayTrack: {
    flex: 1,
    height: 8,
    backgroundColor: a.backgroundElevated,
    borderRadius: radius[1],
    overflow: 'hidden',
  },
  awayBar: {
    height: '100%',
    borderRadius: radius[1],
  },
  label: {
    width: 72,
    textAlign: 'center',
    fontSize: font.caption,
    fontFamily: 'Inter_600SemiBold',
    color: a.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  value: {
    fontSize: font.label,
    fontFamily: 'Inter_700Bold',
    minWidth: 32,
    textAlign: 'center',
  },
});
