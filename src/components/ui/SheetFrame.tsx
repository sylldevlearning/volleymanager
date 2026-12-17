/**
 * Frame of a sheet inside a transparent Modal (docs/plans/1.3.md §2.3 A).
 * Portrait: dimmed backdrop above, sheet at the bottom (unchanged).
 * Landscape: the sheet becomes a full-height panel on the right, so the score
 * stays visible on the left — 640 × 360 phones included.
 *
 * The tree is the same in both orientations (only styles change): turning the
 * device never remounts the sheet, so a selection in progress is kept.
 */
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOrientation } from '../../hooks/useOrientation';
import { sidePanelWidth } from '../../features/match/landscapeLayout';
import { radius } from '../../theme/tokens';

interface SheetFrameProps {
  onBackdropPress?: () => void;
  backdropLabel?: string;
  /** The sheet's own look (background, top radius, maxHeight, padding) */
  sheetStyle: StyleProp<ViewStyle>;
  children: ReactNode;
  testID?: string;
}

export function SheetFrame({ onBackdropPress, backdropLabel, sheetStyle, children, testID }: SheetFrameProps) {
  const { landscape, width } = useOrientation();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, landscape && styles.rootSide]} testID={testID}>
      <Pressable
        style={styles.backdrop}
        onPress={onBackdropPress}
        accessibilityLabel={backdropLabel}
        testID={testID ? `${testID}-backdrop` : undefined}
      />
      <View
        style={[
          sheetStyle,
          landscape && [styles.panel, { width: sidePanelWidth({ width }), paddingTop: insets.top, paddingRight: insets.right }],
        ]}
        testID={testID ? `${testID}-sheet` : undefined}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  rootSide: { flexDirection: 'row' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  panel: {
    height: '100%',
    maxHeight: '100%',
    borderTopLeftRadius: radius[5],
    borderBottomLeftRadius: radius[5],
    borderTopRightRadius: 0,
  },
});
