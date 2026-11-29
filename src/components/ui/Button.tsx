/**
 * The app's button (docs/plans/1.3.md §1.4): one look for every main action.
 *
 * - primary: red fill (main action of a screen)
 * - secondary: blue fill
 * - outline: surface with a border (second choice next to a primary)
 * - danger: error-coloured text and border (delete, stop)
 * - ghost: text only
 *
 * 56 / 48 / 40 dp high (`lg` / `md` / `sm`), label on one line that shrinks for long
 * languages, phone font capped like every Text of the app.
 */
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from './Text';
import { font } from '../../theme/typography';
import { radius, spacing } from '../../theme/tokens';
import { useAppTheme, useThemedStyles, type AppTheme } from '../../theme/useAppTheme';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
export type ButtonSize = 'lg' | 'md' | 'sm';

/** lg: main action at the bottom of a screen · md: sheets, rows · sm: inline */
export const BUTTON_HEIGHT = { lg: 56, md: 48, sm: 40 } as const;

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  /** Shows a spinner and ignores presses (saving…) */
  loading?: boolean;
  /** Icon drawn before the label (lucide icon, sized by the caller) */
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  testID?: string;
}

function colorsOf(variant: ButtonVariant, c: AppTheme): { bg: string; fg: string; border: string } {
  switch (variant) {
    case 'primary': return { bg: c.fill, fg: c.onFill, border: c.fill };
    case 'secondary': return { bg: c.secondaryFill, fg: c.onSecondaryFill, border: c.secondaryFill };
    case 'outline': return { bg: c.backgroundSurface, fg: c.textPrimary, border: c.backgroundElevated };
    case 'danger': return { bg: 'transparent', fg: c.error, border: c.error + '66' };
    case 'ghost': return { bg: 'transparent', fg: c.color, border: 'transparent' };
  }
}

export function Button({
  label, onPress, variant = 'primary', size = 'md', disabled = false, loading = false,
  icon, style, accessibilityLabel, testID,
}: ButtonProps) {
  const theme = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const { bg, fg, border } = colorsOf(variant, theme);
  const inactive = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      hitSlop={size === 'sm' ? 4 : undefined}
      testID={testID}
      style={({ pressed }) => [
        styles.base,
        { minHeight: BUTTON_HEIGHT[size], backgroundColor: bg, borderColor: border },
        size === 'sm' && styles.small,
        pressed && !inactive && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} testID="button-spinner" />
      ) : (
        <View style={styles.content}>
          {icon}
          <Text
            style={[styles.label, size === 'lg' && styles.labelLarge, size === 'sm' && styles.labelSmall, { color: fg }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
          >
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const makeStyles = (_a: AppTheme) => StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing[4],
    borderRadius: radius[3],
    borderWidth: 1,
  },
  small: { paddingHorizontal: spacing[3] },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
  content: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing[2], maxWidth: '100%' },
  label: { fontSize: font.body, fontFamily: 'Inter_700Bold', flexShrink: 1 },
  labelLarge: { fontSize: font.headline },
  labelSmall: { fontSize: font.label },
});
