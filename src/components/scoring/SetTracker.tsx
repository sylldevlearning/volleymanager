import { StyleSheet, View } from 'react-native';
import { Text } from '../ui/Text';
import { useThemedStyles, type AppTheme } from '../../theme/useAppTheme';
import { useResponsive } from '../../hooks/useResponsive';
import { font } from '../../theme/typography';
import { spacing, radius } from '../../theme/tokens';

interface SetScore {
  home: number;
  away: number;
}

interface SetTrackerProps {
  setScores: SetScore[];
  currentSetNumber: number;
  maxSets: number;
  /** Narrow column (centre of the landscape match screens): compact tabs whatever the window width */
  compact?: boolean;
}

export function SetTracker({ setScores, currentSetNumber, maxSets, compact }: SetTrackerProps) {
  const styles = useThemedStyles(makeStyles);
  // Under 370 dp (Galaxy S7…) five tabs plus the help button no longer fit at full width
  const isSmall = useResponsive().isSmall || compact === true;
  const slots = Array.from({ length: maxSets }, (_, i) => i + 1);

  return (
    <View style={[styles.container, isSmall && styles.containerCompact]}>
      {slots.map((setNum) => {
        const isFinished = setNum < currentSetNumber;
        const isCurrent = setNum === currentSetNumber;
        const score = setScores[setNum - 1];

        return (
          <View
            key={setNum}
            style={[
              styles.setSlot,
              isSmall && styles.setSlotCompact,
              isCurrent && styles.setSlotActive,
              isFinished && styles.setSlotFinished,
            ]}
          >
            <Text style={styles.setLabel}>S{setNum}</Text>
            {isFinished && score ? (
              <Text style={styles.setScore}>{score.home}-{score.away}</Text>
            ) : isCurrent ? (
              <View style={styles.dot} />
            ) : (
              <Text style={styles.dash}>—</Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  container: {
    flexDirection: 'row',
    gap: spacing[2],
    justifyContent: 'center',
    paddingHorizontal: spacing[4],
  },
  containerCompact: { gap: spacing[1], paddingHorizontal: spacing[2] },
  setSlotCompact: { minWidth: 44, paddingHorizontal: spacing[1] },
  setSlot: {
    alignItems: 'center',
    paddingHorizontal: spacing[2],
    paddingVertical: spacing[1],
    borderRadius: radius[2],
    backgroundColor: a.backgroundSurface,
    borderWidth: 1,
    borderColor: a.backgroundElevated,
    minWidth: 52,
  },
  setSlotActive: {
    borderColor: a.color,
    backgroundColor: a.muted,
  },
  setSlotFinished: {
    borderColor: a.backgroundHover,
  },
  setLabel: {
    fontSize: font.caption,
    fontFamily: 'Inter_700Bold',
    color: a.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: spacing.half,
  },
  setScore: {
    fontSize: font.caption,
    fontFamily: 'Inter_600SemiBold',
    color: a.textSecondary,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: radius[1],
    backgroundColor: a.fill,
    marginTop: spacing.half,
  },
  dash: {
    fontSize: font.caption,
    color: a.textMuted,
  },
});
