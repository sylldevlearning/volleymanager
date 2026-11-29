import { StyleSheet, Pressable } from 'react-native';
import { Text } from '../ui/Text';
import { RotateCcw } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useThemedStyles, useAppTheme, type AppTheme } from '../../theme/useAppTheme';
import { font } from '../../theme/typography';
import { spacing, radius } from '../../theme/tokens';

interface UndoButtonProps {
  onPress: () => void;
  disabled?: boolean;
}

export function UndoButton({ onPress, disabled }: UndoButtonProps) {
  const colors = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const { t } = useTranslation();

  return (
    <Pressable
      style={({ pressed }) => [
        styles.button,
        pressed && styles.buttonPressed,
        disabled && styles.buttonDisabled,
      ]}
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={t('match.undo')}
      accessibilityRole="button"
    >
      <RotateCcw size={18} color={disabled ? colors.textMuted : colors.textSecondary} />
      <Text style={[styles.text, disabled && styles.textDisabled]}>{t('match.undo')}</Text>
    </Pressable>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    borderRadius: radius[3],
    backgroundColor: a.backgroundSurface,
    borderWidth: 1,
    borderColor: a.backgroundElevated,
  },
  buttonPressed: { opacity: 0.7 },
  buttonDisabled: { opacity: 0.4 },
  text: {
    fontSize: font.label,
    fontFamily: 'Inter_500Medium',
    color: a.textSecondary,
  },
  textDisabled: { color: a.textMuted },
});
