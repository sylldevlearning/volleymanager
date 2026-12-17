/**
 * Keeps text fields above the on-screen keyboard (docs/plans/1.3.md §2.3 bis).
 *
 * Android draws edge to edge (mandatory on Android 16, enabled by Expo on older
 * versions), so the window is no longer resized when the keyboard opens:
 * `adjustResize` does nothing and the screen has to add the room itself. Same
 * `padding` behaviour as iOS. In landscape the keyboard takes about half of a
 * 360 dp phone, so the content inside must scroll (`ScrollView` / `FlatList`
 * with `keyboardShouldPersistTaps="handled"`).
 */
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

export const KEYBOARD_BEHAVIOR = 'padding' as const;

interface KeyboardAvoiderProps {
  children: ReactNode;
  /** Fill the parent (screens). A bottom sheet passes `false` and its own style. */
  fill?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function KeyboardAvoider({ children, fill = true, style }: KeyboardAvoiderProps) {
  return (
    <KeyboardAvoidingView behavior={KEYBOARD_BEHAVIOR} style={[fill && styles.fill, style]}>
      {children}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
