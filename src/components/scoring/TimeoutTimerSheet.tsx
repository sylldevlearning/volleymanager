import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../ui/Text';
import * as Haptics from 'expo-haptics';
import { useAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { useTranslation } from 'react-i18next';
import { useThemedStyles, useAppTheme, type AppTheme } from '../../theme/useAppTheme';
import { timeoutSheetLayout } from './timeoutSheetLayout';
import { MODAL_ORIENTATIONS, isLandscape } from '../../hooks/useOrientation';
import { font } from '../../theme/typography';
import { spacing, radius } from '../../theme/tokens';

const TIMEOUT_DURATION = 30;

interface TimeoutTimerSheetProps {
  visible: boolean;
  teamName: string;
  teamColor: string;
  onEnd: () => void;
  onCancel?: () => void;
}

export function TimeoutTimerSheet({ visible, teamName, teamColor, onEnd, onCancel }: TimeoutTimerSheetProps) {
  const colors = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const layout = timeoutSheetLayout(window);
  // Landscape: full-height panel on the right, the score stays visible (same tree, styles only)
  const side = isLandscape(window);
  const [seconds, setSeconds] = useState(TIMEOUT_DURATION);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const hasBuzzed = useRef(false);

  // expo-audio: hook manages lifecycle automatically
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const player = useAudioPlayer(require('../../../assets/sounds/buzzer.wav'));

  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!visible) return;

    setSeconds(TIMEOUT_DURATION);
    hasBuzzed.current = false;

    intervalRef.current = setInterval(() => {
      setSeconds((s) => {
        if (s <= 1) {
          if (!hasBuzzed.current) {
            hasBuzzed.current = true;
            playBuzzer();
          }
          return 0;
        }
        return s - 1;
      });
    }, 1000);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [visible]);

  function playBuzzer() {
    try {
      player.seekTo(0);
      player.play();
    } catch { /* ignore */ }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    setTimeout(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning), 300);
    setTimeout(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning), 600);
  }

  const handleEnd = () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    onEnd();
  };

  const handleCancel = () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    onCancel?.();
  };

  const progress = seconds / TIMEOUT_DURATION;
  const isUrgent = seconds <= 10;

  return (
    <Modal supportedOrientations={MODAL_ORIENTATIONS} visible={visible} transparent animationType="fade">
      <View style={[styles.overlay, side ? styles.overlaySide : { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <View
          style={[
            styles.card,
            { width: layout.cardWidth },
            side && [styles.cardSide, { paddingTop: spacing[4] + insets.top, paddingBottom: spacing[4] + insets.bottom, paddingRight: spacing[5] + insets.right }],
          ]}
          testID="timeout-card"
        >
          <Text style={styles.title}>{t('timeout.title')}</Text>
          <Text style={[styles.teamName, { color: teamColor }]}>{teamName}</Text>

          <View style={styles.timerContainer}>
            <Text
              style={[
                styles.timer,
                { fontSize: layout.timerFontSize, lineHeight: layout.timerLineHeight },
                isUrgent && styles.timerUrgent,
              ]}
            >
              {String(seconds).padStart(2, '0')}
            </Text>
            <View style={styles.progressBar}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${progress * 100}%` as `${number}%`,
                    backgroundColor: isUrgent ? colors.error : teamColor,
                  },
                ]}
              />
            </View>
          </View>

          {seconds === 0 && (
            <Text style={styles.buzzerText}>{t('timeout.finished')}</Text>
          )}

          <Pressable
            style={({ pressed }) => [styles.endBtn, pressed && styles.endBtnPressed]}
            onPress={handleEnd}
            accessibilityRole="button"
          >
            <Text style={styles.endBtnText}>{t('timeout.endNow')}</Text>
          </Pressable>

          {onCancel && (
            <Pressable
              style={({ pressed }) => [styles.cancelBtn, pressed && styles.endBtnPressed]}
              onPress={handleCancel}
              accessibilityRole="button"
            >
              <Text style={styles.cancelBtnText}>{t('timeout.cancel')}</Text>
            </Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlaySide: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'stretch' },
  cardSide: {
    height: '100%',
    justifyContent: 'center',
    gap: spacing[3],
    paddingHorizontal: spacing[5],
    borderRadius: 0,
    borderTopLeftRadius: radius[6],
    borderBottomLeftRadius: radius[6],
  },
  card: {
    backgroundColor: a.backgroundSurface,
    borderRadius: radius[6],
    padding: spacing[8],
    alignItems: 'center',
    gap: spacing[4],
    borderWidth: 1,
    borderColor: a.backgroundElevated,
  },
  title: {
    fontSize: font.label,
    fontFamily: 'Inter_600SemiBold',
    color: a.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  teamName: {
    fontSize: font.headline,
    fontFamily: 'Inter_700Bold',
  },
  timerContainer: {
    alignItems: 'center',
    gap: spacing[3],
    width: '100%',
  },
  timer: {
    fontFamily: 'Inter_900Black',
    color: a.textPrimary,
    includeFontPadding: false,
  },
  timerUrgent: {
    color: a.error,
  },
  progressBar: {
    width: '100%',
    height: 6,
    backgroundColor: a.backgroundElevated,
    borderRadius: radius[1],
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius[1],
  },
  buzzerText: {
    fontSize: font.label,
    fontFamily: 'Inter_600SemiBold',
    color: a.error,
  },
  endBtn: {
    marginTop: spacing[2],
    backgroundColor: a.backgroundElevated,
    paddingHorizontal: spacing[8],
    paddingVertical: spacing[3],
    borderRadius: radius[4],
    width: '100%',
    alignItems: 'center',
  },
  endBtnPressed: { opacity: 0.7 },
  endBtnText: {
    fontSize: font.body,
    fontFamily: 'Inter_600SemiBold',
    color: a.textPrimary,
  },
  cancelBtn: {
    paddingHorizontal: spacing[8],
    paddingVertical: spacing[2],
    borderRadius: radius[4],
    width: '100%',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: a.error + '50',
  },
  cancelBtnText: {
    fontSize: font.label,
    fontFamily: 'Inter_500Medium',
    color: a.error,
  },
});
