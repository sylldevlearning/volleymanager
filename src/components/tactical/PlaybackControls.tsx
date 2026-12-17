import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../ui/Text';
import { useTranslation } from 'react-i18next';
import { useThemedStyles, type AppTheme } from '../../theme/useAppTheme';
import { font } from '../../theme/typography';
import { spacing, radius } from '../../theme/tokens';

type StepPhase = 'idle' | 'showing' | 'animating' | 'done';

interface PlaybackControlsProps {
  historyViewStep: number; // -1 = live, ≥0 = browsing history at that index
  historyTotal: number;    // number of completed steps saved in history
  totalSteps: number;      // historyTotal + pending groups still on board
  stepPhase: StepPhase;
  hasArrows: boolean;      // current live drawings exist
  onStepForward: () => void;
  onStepBack: () => void;
  onGoToStart: () => void;
}

export function PlaybackControls({
  historyViewStep,
  historyTotal,
  totalSteps,
  stepPhase,
  hasArrows,
  onStepForward,
  onStepBack,
  onGoToStart,
}: PlaybackControlsProps) {
  const styles = useThemedStyles(makeStyles);
  const { t } = useTranslation();
  const isAnimating = stepPhase !== 'idle';
  const inHistory = historyViewStep >= 0;

  const canGoToStart = !isAnimating && historyTotal > 0;
  const canBack = !isAnimating && (inHistory ? historyViewStep > 0 : historyTotal > 0);
  const canForward = !isAnimating && (hasArrows || inHistory);

  let stepLabel: string;
  if (inHistory) {
    stepLabel = t('tactical.playback.stepOf', { current: historyViewStep + 1, total: totalSteps });
  } else if (hasArrows && totalSteps > 0) {
    stepLabel = t('tactical.playback.stepOf', { current: historyTotal + 1, total: totalSteps });
  } else if (historyTotal > 0) {
    stepLabel = t('tactical.playback.historyCount', { count: historyTotal });
  } else {
    stepLabel = '—';
  }

  const labelActive = inHistory || (hasArrows && totalSteps > 0);

  return (
    <View style={styles.container}>
      {/* ⏮ Go to start */}
      <Pressable
        style={[styles.btn, !canGoToStart && styles.btnDisabled]}
        onPress={onGoToStart}
        disabled={!canGoToStart}
        accessibilityRole="button"
        accessibilityLabel={t('tactical.playback.start')}
      >
        <Text style={[styles.btnIcon, !canGoToStart && styles.btnIconDisabled]}>⏮</Text>
      </Pressable>

      {/* ◀ Step back */}
      <Pressable
        style={[styles.btn, !canBack && styles.btnDisabled]}
        onPress={onStepBack}
        disabled={!canBack}
        accessibilityRole="button"
        accessibilityLabel={t('tactical.playback.back')}
      >
        <Text style={[styles.btnIcon, !canBack && styles.btnIconDisabled]}>◀</Text>
      </Pressable>

      {/* Step indicator */}
      <View style={styles.indicator}>
        <Text style={labelActive ? styles.indicatorText : styles.indicatorTextMuted}>
          {stepLabel}
        </Text>
      </View>

      {/* ▶ Step forward / advance */}
      <Pressable
        style={[styles.btn, styles.btnPrimary, !canForward && styles.btnDisabled]}
        onPress={onStepForward}
        disabled={!canForward}
        accessibilityRole="button"
        accessibilityLabel={t('tactical.playback.forward')}
      >
        <Text style={[styles.btnIcon, styles.btnPrimaryIcon, !canForward && styles.btnIconDisabled]}>▶</Text>
      </Pressable>
    </View>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
    paddingVertical: spacing[2],
    paddingHorizontal: spacing[3],
    backgroundColor: a.backgroundSurface,
    borderTopWidth: 1,
    borderTopColor: a.backgroundElevated,
  },
  btn: {
    width: 40,
    height: 40,
    borderRadius: radius[3],
    backgroundColor: a.backgroundElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPrimary: {
    backgroundColor: a.fill,
  },
  btnDisabled: {
    opacity: 0.35,
  },
  btnIcon: {
    fontSize: font.body,
    color: a.textPrimary,
  },
  btnPrimaryIcon: { color: a.onFill },
  btnIconDisabled: {
    color: a.textMuted,
  },
  indicator: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indicatorText: {
    fontSize: font.label,
    fontFamily: 'Inter_600SemiBold',
    color: a.textPrimary,
    textAlign: 'center',
  },
  indicatorTextMuted: {
    fontSize: font.label,
    fontFamily: 'Inter_400Regular',
    color: a.textMuted,
    textAlign: 'center',
  },
});
