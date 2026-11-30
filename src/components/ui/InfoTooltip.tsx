import React, { useState } from 'react';
import { ScrollView, Modal, Pressable, StyleSheet, TouchableWithoutFeedback, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from './Text';
import { useTranslation } from 'react-i18next';
import { useThemedStyles, type AppTheme } from '../../theme/useAppTheme';
import { font } from '../../theme/typography';
import { spacing, radius } from '../../theme/tokens';
import { MODAL_ORIENTATIONS } from '../../hooks/useOrientation';

interface InfoTooltipProps {
  textKey: string;
}

export function InfoTooltip({ textKey }: InfoTooltipProps) {
  const styles = useThemedStyles(makeStyles);
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const insets = useSafeAreaInsets();

  return (
    <>
      <Pressable
        onPress={() => setVisible(true)}
        style={styles.btn}
        accessibilityRole="button"
        accessibilityLabel="Info"
        hitSlop={8}
      >
        <Text style={styles.btnText}>?</Text>
      </Pressable>

      <Modal supportedOrientations={MODAL_ORIENTATIONS}
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={() => setVisible(false)}
      >
        <TouchableWithoutFeedback onPress={() => setVisible(false)}>
          <View style={[styles.overlay, { paddingBottom: spacing[4] + insets.bottom }]}>
            <TouchableWithoutFeedback>
              <View style={styles.popup}>
                <ScrollView bounces={false}>
                  <Text style={styles.text}>{t(textKey)}</Text>
                </ScrollView>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  btn: {
    width: 24,
    height: 24,
    borderRadius: radius[3],
    backgroundColor: a.backgroundElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    fontSize: font.label,
    fontFamily: 'Inter_700Bold',
    color: a.textSecondary,
    lineHeight: 16,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'flex-end',
    justifyContent: 'flex-start',
    paddingTop: spacing[16],
    paddingRight: spacing[4],
  },
  popup: {
    flexShrink: 1,
    backgroundColor: a.backgroundSurface,
    borderRadius: radius[3],
    padding: spacing[4],
    maxWidth: 280,
  },
  text: {
    fontSize: font.body,
    fontFamily: 'Inter_400Regular',
    color: a.textPrimary,
    lineHeight: 20,
  },
});
