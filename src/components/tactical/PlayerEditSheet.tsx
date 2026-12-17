import React, { useEffect, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, TextInput } from '../ui/Text';
import { KeyboardAvoider } from '../ui/KeyboardAvoider';
import { X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { palette, spacing, radius, CONTENT_MAX_WIDTH } from '../../theme/tokens';
import type { PlayerPosition } from '../../models/tactical';
import { useThemedStyles, useAppTheme, type AppTheme } from '../../theme/useAppTheme';
import { font } from '../../theme/typography';
import { Button } from '../ui/Button';
import { MODAL_ORIENTATIONS } from '../../hooks/useOrientation';

const JERSEY_COLORS = [
  '#1D4ED8',
  '#E63946',
  '#FBBF24',
  '#2EA043',
  '#F59E0B',
  '#8B5CF6',
  '#EC4899',
  '#FFFFFF',
] as const;

interface PlayerEditSheetProps {
  visible: boolean;
  player: PlayerPosition | null;
  onClose: () => void;
  onSave: (
    playerId: string,
    updates: { number: number; firstName: string; lastName: string; customColor?: string },
  ) => void;
}

export function PlayerEditSheet({ visible, player, onClose, onSave }: PlayerEditSheetProps) {
  const colors = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [numberStr, setNumberStr] = useState('');
  const [lastName, setLastName] = useState('');
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (player && visible) {
      setNumberStr(String(player.number));
      setLastName((player.lastName ?? '').trim());
      setSelectedColor(player.customColor ?? null);
      setError('');
    }
  }, [player?.playerId, visible]);

  function handleSave() {
    const num = parseInt(numberStr, 10);
    if (isNaN(num) || num < 0 || num > 99) {
      setError(t('player.numberRequired'));
      return;
    }
    if (!player) return;
    onSave(player.playerId, {
      number: num,
      firstName: (player.firstName ?? '').trim(),
      lastName: lastName.trim(),
      customColor: selectedColor ?? undefined,
    });
    onClose();
  }

  if (!player) return null;

  const teamColor = player.isHome ? palette.teamHome : palette.teamAway;
  const headerColor = player.customColor ?? (player.isLibero ? '#FBBF24' : teamColor);

  return (
    <Modal supportedOrientations={MODAL_ORIENTATIONS}
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <KeyboardAvoider fill={false} style={styles.kav}>
          <View style={[styles.sheet, { paddingBottom: (Platform.OS === 'ios' ? 32 : 20) + insets.bottom }]}>
            <View style={styles.handle} />

            <View style={styles.header}>
              <View style={[styles.headerDot, { backgroundColor: headerColor }]} />
              <Text style={styles.title}>{t('player.quickEdit')}</Text>
              <Pressable onPress={onClose} style={styles.closeBtn} accessibilityRole="button">
                <X size={18} color={colors.textSecondary} />
              </Pressable>
            </View>

            {/* Landscape phone: 360 dp high, the content scrolls under the header */}
            <ScrollView style={styles.body} keyboardShouldPersistTaps="handled">
            <View style={styles.fields}>
              <View style={styles.fieldNumber}>
                <Text style={styles.fieldLabel}>{t('player.numberOnly')}</Text>
                <TextInput
                  style={[styles.input, styles.inputNumber]}
                  value={numberStr}
                  onChangeText={(v) => { setNumberStr(v); setError(''); }}
                  keyboardType="number-pad"
                  maxLength={2}
                  autoFocus
                  selectTextOnFocus
                  placeholderTextColor={colors.textMuted}
                  accessibilityLabel={t('player.numberOnly')}
                />
              </View>
              <View style={styles.fieldName}>
                <Text style={styles.fieldLabel}>{t('player.namePlaceholder')}</Text>
                <TextInput
                  style={styles.input}
                  value={lastName}
                  onChangeText={setLastName}
                  placeholder={t('player.namePlaceholder')}
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="words"
                  returnKeyType="done"
                  onSubmitEditing={handleSave}
                  accessibilityLabel="Nom"
                />
              </View>
            </View>

            {/* Jersey colour picker */}
            <View style={styles.colorSection}>
              <Text style={styles.fieldLabel}>{t('player.color')}</Text>
              <View style={styles.colorRow}>
                {/* Reset to team default */}
                <Pressable
                  style={[styles.colorSwatch, styles.colorSwatchReset, selectedColor === null && styles.colorSwatchActive]}
                  onPress={() => setSelectedColor(null)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: selectedColor === null }}
                  accessibilityLabel="Équipe"
                >
                  <View style={[styles.colorSwatchInner, { backgroundColor: teamColor }]} />
                  <View style={styles.resetX}>
                    <Text style={styles.resetXText}>↺</Text>
                  </View>
                </Pressable>

                {JERSEY_COLORS.map((color) => {
                  const active = selectedColor === color;
                  return (
                    <Pressable
                      key={color}
                      style={[
                        styles.colorSwatch,
                        { backgroundColor: color },
                        color === '#FFFFFF' && styles.colorSwatchWhiteBorder,
                        active && styles.colorSwatchActive,
                      ]}
                      onPress={() => setSelectedColor(color)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={color}
                    >
                      {active && (
                        <Text style={[styles.checkmark, { color: color === '#FFFFFF' || color === '#FBBF24' || color === '#F59E0B' ? '#000' : '#fff' }]}>✓</Text>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {!!error && <Text style={styles.error}>{error}</Text>}

            <Button label={t('common.save')} onPress={handleSave} style={styles.saveBtn} />
            </ScrollView>
          </View>
        </KeyboardAvoider>
      </View>
    </Modal>
  );
}

const SWATCH_SIZE = 32;

const makeStyles = (a: AppTheme) => StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  kav: { width: '100%', maxWidth: CONTENT_MAX_WIDTH, maxHeight: '100%', alignSelf: 'center' },
  body: { flexGrow: 0 },
  sheet: {
    flexShrink: 1,
    backgroundColor: a.backgroundSurface,
    borderTopLeftRadius: radius[5],
    borderTopRightRadius: radius[5],
    paddingBottom: Platform.OS === 'ios' ? 32 : 20,
    borderTopWidth: 1,
    borderColor: a.backgroundElevated,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: radius[1],
    backgroundColor: a.backgroundHover,
    alignSelf: 'center',
    marginTop: spacing[2],
    marginBottom: spacing[1],
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing[5],
    paddingVertical: spacing[3],
    gap: spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: a.backgroundElevated,
  },
  headerDot: { width: 10, height: 10, borderRadius: radius[2] },
  title: { flex: 1, fontSize: font.body, fontFamily: 'Inter_700Bold', color: a.textPrimary },
  closeBtn: { padding: spacing[1] },
  fields: {
    flexDirection: 'row',
    gap: spacing[3],
    paddingHorizontal: spacing[5],
    paddingTop: spacing[4],
    paddingBottom: spacing[2],
  },
  fieldNumber: { width: 72 },
  fieldName: { flex: 1 },
  fieldLabel: {
    fontSize: font.caption,
    fontFamily: 'Inter_600SemiBold',
    color: a.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: spacing[1],
  },
  input: {
    backgroundColor: a.backgroundElevated,
    borderWidth: 1,
    borderColor: a.backgroundHover,
    borderRadius: radius[3],
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[3],
    fontSize: font.body,
    fontFamily: 'Inter_400Regular',
    color: a.textPrimary,
  },
  inputNumber: {
    textAlign: 'center',
    fontSize: font.title,
    fontFamily: 'Inter_700Bold',
  },
  // Colour picker
  colorSection: {
    paddingHorizontal: spacing[5],
    paddingBottom: spacing[3],
  },
  colorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
  },
  colorSwatch: {
    width: SWATCH_SIZE,
    height: SWATCH_SIZE,
    borderRadius: SWATCH_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  colorSwatchActive: {
    borderColor: '#fff',
  },
  colorSwatchWhiteBorder: {
    borderColor: a.backgroundHover,
  },
  colorSwatchReset: {
    backgroundColor: a.backgroundElevated,
    overflow: 'hidden',
  },
  colorSwatchInner: {
    width: 14,
    height: 14,
    borderRadius: radius[2],
  },
  resetX: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    width: 13,
    height: 13,
    borderRadius: radius[2],
    backgroundColor: a.backgroundSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetXText: {
    fontSize: 8, // glyph badge: "×" in a 13 px button
    color: a.textSecondary,
    lineHeight: 10,
  },
  checkmark: {
    fontSize: font.label,
    fontFamily: 'Inter_700Bold',
  },
  error: {
    fontSize: font.caption,
    fontFamily: 'Inter_400Regular',
    color: a.error,
    paddingHorizontal: spacing[5],
    marginBottom: spacing[1],
  },
  saveBtn: { marginHorizontal: spacing[5], marginTop: spacing[2] },
});
